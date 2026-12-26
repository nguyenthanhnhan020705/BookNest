import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db";
import { session, user, verification } from "@/db/schema";
import { getAuth } from "@/lib/auth";
import { getSessionUser, isSessionRefreshDue } from "@/lib/session";

const request = vi.hoisted(() => ({ cookie: "" }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ cookie: request.cookie }),
  // As in a page, where cookies are read-only.
  cookies: async () => ({ set: () => { throw new Error("read-only"); } }),
}));

const BASE = "http://localhost:3000";
const DAY = 24 * 60 * 60 * 1000;
const PASSWORD = "mat-khau-cu-1";

function call(path: string, body?: object, cookie = "") {
  const headers = { "content-type": "application/json", origin: BASE, cookie };
  return getAuth().handler(new Request(`${BASE}/api/auth${path}`, { method: body ? "POST" : "GET", headers, body: body && JSON.stringify(body) }));
}

let email: string;
let userId: string;
let cookie: string;

beforeEach(async () => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  email = `${randomUUID()}@example.com`;
  const response = await call("/sign-up/email", { name: "A", email, password: PASSWORD });
  cookie = response.headers.getSetCookie().map((each) => each.split(";")[0]).join("; ");
  userId = (await db.select().from(user).where(eq(user.email, email)))[0]!.id;
});

describe("password reset links", () => {
  const requestLink = async () => {
    const known = new Set((await links()).map(({ identifier }) => identifier));
    await call("/request-password-reset", { email, redirectTo: "/reset-password" });
    return (await links()).find(({ identifier }) => !known.has(identifier))!.identifier.replace("reset-password:", "");
  };
  const links = () => db.select().from(verification).where(eq(verification.value, userId));
  const reset = async (token: string) => (await call("/reset-password", { token, newPassword: "mat-khau-khac-3" })).status;

  it("all stop working once one of them was used", async () => {
    const [first, second] = [await requestLink(), await requestLink()];
    expect(await reset(second)).toBe(200);
    expect(await reset(first)).toBe(400);
  });

  it("stop working once the password was changed in the settings, not after a failed change", async () => {
    const token = await requestLink();
    const change = (currentPassword: string) => call("/change-password", { currentPassword, newPassword: "mat-khau-moi-2" }, cookie);
    expect((await change("sai-mat-khau")).status).toBe(400);
    expect(await links()).toHaveLength(1);
    expect((await change(PASSWORD)).status).toBe(200);
    expect(await reset(token)).toBe(400);
  });
});

describe("staying signed in", () => {
  const stored = async () => (await db.select().from(session).where(eq(session.userId, userId)))[0]!;

  it("leaves the refresh to a request that can also send the new cookie", async () => {
    request.cookie = cookie;
    expect(await isSessionRefreshDue()).toBe(false);
    const old = { updatedAt: new Date(Date.now() - 2 * DAY), expiresAt: new Date(Date.now() + 5 * DAY) };
    await db.update(session).set(old).where(eq(session.userId, userId));

    expect(await getSessionUser()).toMatchObject({ id: userId });
    expect(await isSessionRefreshDue()).toBe(true);
    expect((await stored()).expiresAt).toEqual(old.expiresAt);

    const response = await call("/get-session", undefined, cookie);
    expect(response.headers.getSetCookie().join()).toMatch(/session_token=.*Max-Age=604800/i);
    expect((await stored()).expiresAt.getTime()).toBeGreaterThan(Date.now() + 6 * DAY);
    expect(await isSessionRefreshDue()).toBe(false);
  });
});
