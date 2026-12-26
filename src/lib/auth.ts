import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { and, eq, like } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { sendPasswordResetEmail } from "./mail";

/** Once the password has changed, links sent before must not change it again. */
async function deleteResetLinks(userId: string) {
  await db.delete(schema.verification)
    .where(and(eq(schema.verification.value, userId), like(schema.verification.identifier, "reset-password:%")));
}

function createAuth() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    throw new Error("BETTER_AUTH_SECRET is required in production. See .env.example.");
  }
  const baseURL = process.env.BETTER_AUTH_URL;
  if (!baseURL && process.env.NODE_ENV === "production") {
    throw new Error("BETTER_AUTH_URL is required in production. See .env.example.");
  }
  return betterAuth({
    appName: "BookNest",
    baseURL: baseURL || "http://localhost:3000",
    secret: secret || "booknest-development-only-secret-0000",
    // `next dev` picks another port when 3000 is busy.
    trustedOrigins: process.env.NODE_ENV === "production" ? [] : ["http://localhost:*"],
    telemetry: { enabled: false },
    database: drizzleAdapter(db, { provider: "pg", schema }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: 60 * 60,
      onPasswordReset: ({ user }) => deleteResetLinks(user.id),
      sendResetPassword: async ({ user, url }) => sendPasswordResetEmail(user.email, url),
    },
    hooks: {
      after: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/change-password") return;
        // An error instead when the password was not changed.
        const { user } = (ctx.context.returned ?? {}) as { user?: { id: string } };
        if (user) await deleteResetLinks(user.id);
      }),
    },
    rateLimit: { enabled: process.env.NODE_ENV === "production", storage: "database" },
    plugins: [nextCookies()],
  });
}

let instance: ReturnType<typeof createAuth> | undefined;

/** Created on first use, so `next build` needs no secrets. */
export function getAuth() {
  return (instance ??= createAuth());
}
