import { betterAuth } from "better-auth";
import { createAuthMiddleware, getSessionFromCtx, isAPIError } from "better-auth/api";
import { magicLink } from "better-auth/plugins/magic-link";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { Pool } from "pg";
import {
  CLIENT_IP_HEADER,
  enforceAuthLimits,
  enforcePasswordCheckLimit,
  IP_TOTAL_RULE,
  ipKey,
  isPasswordCheckPath,
  trustedClientIp,
  warnIfNoTrustedProxy,
  withTrustedClientIp,
} from "./auth-guard.server";
import { query } from "./db.server";
import { isProductionMode, optionalEnv, requiredEnv, validateAuthSecret } from "./env.server";
import {
  logMailError,
  sendExistingAccountMail,
  sendMagicLinkMail,
  sendPasswordResetMail,
  sendSecurityNoticeMail,
  sendVerificationMail,
  sendWelcomeMail,
  startMailRetryWorker,
} from "./mail.server";
import { securityEvents } from "./mail-texts";
import { checkRateLimit, rateLimitResponse } from "./rate-limit.server";
import { redactSecrets } from "./redact";
import { isLocale, localePath } from "../lib/site";

const dbUrl = isProductionMode()
  ? requiredEnv("DATABASE_URL")
  : optionalEnv("DATABASE_URL") || "postgres://127.0.0.1:5432/eduars_dev";

const pool = new Pool({ connectionString: dbUrl });

/**
 * Points straight at the form with the token in the fragment. Browsers never send the fragment,
 * so the token stays out of access logs, proxies and Referer headers.
 */
export function passwordResetLink(betterAuthUrl: string, token: string): string {
  const url = new URL(betterAuthUrl);
  const locale = (url.searchParams.get("callbackURL") ?? "").replace(/^https?:\/\/[^/]+/, "").split("/")[1] ?? "";
  return `${url.origin}${localePath(isLocale(locale) ? locale : "da-dk", "/konto/nulstil/")}#token=${encodeURIComponent(token)}`;
}

/** Other reset, deletion and login links must not outlive a password change. */
async function revokePendingTokens(user: { id: string; email: string }) {
  await query("delete from verification where value = $1 or starts_with(lower(value), lower($2))", [
    user.id,
    `{"type":"magic-link","email":${JSON.stringify(user.email)}`,
  ]);
}

async function afterPasswordChange(user: { id: string; email: string }, event: string) {
  try {
    await revokePendingTokens(user);
    await sendSecurityNoticeMail(user.email, event, { background: true });
  } catch (err) {
    // The password is already changed. Do not report failure to the user.
    logMailError("security_notice", err);
  }
}

export const auth = betterAuth({
  secret: validateAuthSecret(requiredEnv("BETTER_AUTH_SECRET")),
  baseURL: optionalEnv("BETTER_AUTH_URL", "http://127.0.0.1:4177"),
  database: pool,
  advanced: {
    ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    autoSignIn: false,
    revokeSessionsOnPasswordReset: true,
    resetPasswordTokenExpiresIn: 60 * 60,
    sendResetPassword: async ({ user, url, token }) => {
      await sendPasswordResetMail(user.email, passwordResetLink(url, token), { dedupeKey: token, background: true });
    },
    onPasswordReset: async ({ user }) => afterPasswordChange(user, securityEvents.passwordReset),
    onExistingUserSignUp: async ({ user }) => {
      // The screen shows the normal "check your mail" answer. Only the owner of the address learns more.
      if (user.emailVerified) await sendExistingAccountMail(user.email, { background: true });
      else await auth.api.sendVerificationEmail({ body: { email: user.email, callbackURL: "/da-dk/konto/" } });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    expiresIn: 60 * 60,
    sendVerificationEmail: async ({ user, url, token }) => {
      await sendVerificationMail(user.email, url, { dedupeKey: token, background: true });
    },
    afterEmailVerification: async (user) => {
      try {
        await sendWelcomeMail(user.email, user.name || user.email, { dedupeKey: user.id, background: true });
      } catch (err) {
        // The address is confirmed even if the welcome mail fails.
        logMailError("welcome", err);
      }
    },
  },
  // Reset tokens and other verification identifiers are only stored as hashes.
  verification: { storeIdentifier: "hashed" },
  // Replaced by auth-guard.server.ts. The built-in limiter puts all unknown clients in one bucket and only
  // resets after a quiet minute, so steady traffic from one school would end up blocked.
  rateLimit: { enabled: false },
  logger: {
    level: "warn",
    log: (level, message, ...args) => {
      const details = args.map((arg) => (arg instanceof Error ? arg.message : typeof arg === "string" ? arg : "")).filter(Boolean);
      console[level === "error" ? "error" : "warn"](`[auth] ${redactSecrets([message, ...details].join(" "))}`);
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      // Direct auth.api calls carry unfiltered headers, so only requests from handleAuthRequest have a trusted IP.
      enforceAuthLimits(ctx.path, ctx.body, ctx.request?.headers.get(CLIENT_IP_HEADER) ?? null, ctx.query);
      if (isPasswordCheckPath(ctx.path)) {
        const session = await getSessionFromCtx(ctx);
        if (session) enforcePasswordCheckLimit(session.user.id);
      }
      if (ctx.path === "/change-password") return { context: { body: { ...ctx.body, revokeOtherSessions: true } } };
    }),
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/change-password" || isAPIError(ctx.context.returned)) return;
      const user = ctx.context.session?.user ?? ctx.context.newSession?.user;
      if (user) await afterPasswordChange(user, securityEvents.passwordChanged);
    }),
  },
  session: {
    expiresIn: 60 * 60 * 24 * 14,
    updateAge: 60 * 60 * 24,
    cookieCache: { enabled: false },
  },
  user: {
    deleteUser: { enabled: true },
  },
  plugins: [
    magicLink({
      storeToken: "hashed",
      expiresIn: 5 * 60,
      sendMagicLink: async ({ email, url, token }) => {
        await sendMagicLinkMail(email, url, { dedupeKey: token, background: true });
      },
    }),
    tanstackStartCookies(),
  ],
});

warnIfNoTrustedProxy();
startMailRetryWorker();

/** The only HTTP entry to Better Auth. */
export async function handleAuthRequest(request: Request): Promise<Response> {
  if (request.method === "POST") {
    const ip = trustedClientIp(request);
    if (ip) {
      const rl = checkRateLimit("auth.post", ipKey(ip), IP_TOTAL_RULE);
      if (!rl.allowed) return rateLimitResponse(rl);
    }
  }
  return auth.handler(withTrustedClientIp(request));
}

export async function requireAuthSecret() {
  return validateAuthSecret(requiredEnv("BETTER_AUTH_SECRET"));
}
