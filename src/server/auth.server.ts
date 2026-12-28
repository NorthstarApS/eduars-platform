import { betterAuth } from "better-auth";
import { magicLink } from "better-auth/plugins/magic-link";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { Pool } from "pg";
import { isProductionMode, optionalEnv, requiredEnv, validateAuthSecret } from "./env.server";
import { sendMagicLinkMail, sendPasswordResetMail, sendVerificationMail } from "./mail.server";

const dbUrl = isProductionMode()
  ? requiredEnv("DATABASE_URL")
  : optionalEnv("DATABASE_URL") || "postgres://127.0.0.1:5432/eduars_dev";

const pool = new Pool({ connectionString: dbUrl });

export const auth = betterAuth({
  secret: validateAuthSecret(requiredEnv("BETTER_AUTH_SECRET")),
  baseURL: optionalEnv("BETTER_AUTH_URL", "http://127.0.0.1:4177"),
  database: pool,
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    autoSignIn: false,
    sendResetPassword: async ({ user, url }) => {
      await sendPasswordResetMail(user.email, url);
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendVerificationMail(user.email, url);
    },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 30,
    customRules: {
      "/sign-in/email": { window: 60, max: 10 },
      "/sign-up/email": { window: 60, max: 10 },
      "/request-password-reset": { window: 60, max: 5 },
    },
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
      sendMagicLink: async ({ email, url }) => {
        await sendMagicLinkMail(email, url);
      },
    }),
    tanstackStartCookies(),
  ],
});

export async function requireAuthSecret() {
  return validateAuthSecret(requiredEnv("BETTER_AUTH_SECRET"));
}
