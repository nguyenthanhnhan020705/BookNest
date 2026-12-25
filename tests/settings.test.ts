import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/db";
import { user, userSettings } from "@/db/schema";
import { passwordSchema, settingsSchema } from "@/features/settings/schema";
import { listTimezones, setLibraryView, updateProfile, updateSettings } from "@/features/settings/service";
import { createUser } from "./helpers";

const VALID = { timezone: "Asia/Ho_Chi_Minh", theme: "dark", libraryView: "list", defaultGoalType: "", defaultGoalTarget: "" };

describe("settings", () => {
  it("creates then updates only the user's own row", async () => {
    const [userId, other] = [await createUser(), await createUser()];
    await updateSettings(other, VALID);
    await updateSettings(userId, VALID);
    await updateSettings(userId, { ...VALID, theme: "light", defaultGoalType: "days_per_week", defaultGoalTarget: "5" });
    const read = async (id: string) => (await db.select().from(userSettings).where(eq(userSettings.userId, id)))[0];
    expect(await read(userId)).toMatchObject({ theme: "light", defaultGoalType: "days_per_week", defaultGoalTarget: 5 });
    expect(await read(other)).toMatchObject({ theme: "dark", defaultGoalType: null, defaultGoalTarget: null });
  });

  it("remembers the library view without touching other settings or users", async () => {
    const [userId, other] = [await createUser(), await createUser()];
    const read = async (id: string) => (await db.select().from(userSettings).where(eq(userSettings.userId, id)))[0];
    await updateSettings(other, VALID);
    await setLibraryView(userId, "list");
    expect(await read(userId)).toMatchObject({ libraryView: "list", timezone: "Asia/Ho_Chi_Minh" });
    await updateSettings(userId, VALID);
    await setLibraryView(userId, "grid");
    expect(await read(userId)).toMatchObject({ libraryView: "grid", theme: "dark" });
    expect(await read(other)).toMatchObject({ libraryView: "list" });
    await expect(setLibraryView(userId, "wall")).rejects.toThrow();
  });

  it("rejects invalid values", () => {
    const ok = (patch: object) => settingsSchema.safeParse({ ...VALID, ...patch }).success;
    expect(ok({})).toBe(true);
    expect(ok({ timezone: "Mars/Base" })).toBe(false);
    expect(ok({ theme: "neon" })).toBe(false);
    expect(ok({ defaultGoalTarget: "5" })).toBe(false);
    expect(ok({ defaultGoalType: "days_per_week", defaultGoalTarget: "8" })).toBe(false);
    // The same limits as the goal form, which these values prefill.
    expect(ok({ defaultGoalType: "books_per_month", defaultGoalTarget: "100" })).toBe(true);
    expect(ok({ defaultGoalType: "books_per_month", defaultGoalTarget: "101" })).toBe(false);
    expect(passwordSchema.safeParse({ current: "a", password: "12345678", confirm: "12345679" }).success).toBe(false);
  });

  it("renames the profile and ignores a userId in the input", async () => {
    const [userId, other] = [await createUser("Cũ"), await createUser("Khác")];
    await updateProfile(userId, { name: "  Mới ", userId: other, id: other });
    const names = async (id: string) => (await db.select({ name: user.name }).from(user).where(eq(user.id, id)))[0]?.name;
    expect([await names(userId), await names(other)]).toEqual(["Mới", "Khác"]);
    await expect(updateProfile(userId, { name: " " })).rejects.toThrow();
  });

  it("offers Vietnam's time zone once", () => {
    const zones = listTimezones("Asia/Ho_Chi_Minh");
    expect(zones.filter((z) => z === "Asia/Ho_Chi_Minh")).toHaveLength(1);
    expect(zones).not.toContain("Asia/Saigon");
  });
});
