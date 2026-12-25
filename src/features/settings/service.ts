import { eq } from "drizzle-orm";
import { db } from "@/db";
import { user, userSettings } from "@/db/schema";
import { DEFAULT_TIMEZONE } from "@/lib/dates";
import { libraryViewSchema, profileSchema, settingsSchema } from "./schema";

export async function updateProfile(userId: string, input: unknown): Promise<void> {
  const { name } = profileSchema.parse(input);
  await db.update(user).set({ name, updatedAt: new Date() }).where(eq(user.id, userId));
}

export async function updateSettings(userId: string, input: unknown): Promise<void> {
  const values = settingsSchema.parse(input);
  await db.insert(userSettings).values({ userId, ...values })
    .onConflictDoUpdate({ target: userSettings.userId, set: { ...values, updatedAt: new Date() } });
}

/** Remembers how the library was last shown, leaving the other settings alone. */
export async function setLibraryView(userId: string, input: unknown): Promise<void> {
  const libraryView = libraryViewSchema.parse(input);
  await db.insert(userSettings).values({ userId, libraryView })
    .onConflictDoUpdate({ target: userSettings.userId, set: { libraryView, updatedAt: new Date() } });
}

/** Zones this server knows, always including the default and the user's current choice. */
export function listTimezones(current: string): string[] {
  // Some ICU builds list Vietnam only under its old name.
  const zones = Intl.supportedValuesOf("timeZone").filter((zone) => zone !== "Asia/Saigon");
  return [...new Set([...zones, DEFAULT_TIMEZONE, "UTC", current])].sort();
}
