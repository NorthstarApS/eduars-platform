import { betterAuth } from "better-auth";
import { magicLink } from "better-auth/plugins/magic-link";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { Pool } from "pg";
import { optionalEnv, requiredEnv } from "./env.server";
import { sendLocalMail } from "./mail.server";

const pool = new Pool({ connectionString: optionalEnv("DATABASE_URL") || "postgres://127.0.0.1:5432/eduars_dev" });

export const auth = betterAuth({
  secret: requiredEnv("BETTER_AUTH_SECRET"),
  baseURL: optionalEnv("BETTER_AUTH_URL", "http://127.0.0.1:4177"),
  database: pool,
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    autoSignIn: false,
    sendResetPassword: async ({ user, url }) => {
      await sendLocalMail(user.email, "Nulstil adgangskode til Eduars", `Åbn linket for at vælge en ny adgangskode:\n${url}`);
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendLocalMail(user.email, "Bekræft din e-mail til Eduars", `Åbn linket for at bekræfte kontoen:\n${url}`);
    },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 400,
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
        await sendLocalMail(email, "Log ind på Eduars", `Åbn linket for at logge ind uden adgangskode:\n${url}`);
      },
    }),
    tanstackStartCookies(),
  ],
});

export async function requireAuthSecret() {
  requiredEnv("BETTER_AUTH_SECRET");
}
