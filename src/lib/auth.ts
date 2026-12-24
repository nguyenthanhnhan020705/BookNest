import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { sendPasswordResetEmail } from "./mail";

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
      sendResetPassword: async ({ user, url }) => sendPasswordResetEmail(user.email, url),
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
