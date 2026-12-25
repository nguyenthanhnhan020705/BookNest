import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { userSettings } from "@/db/schema";
import { getAuth } from "./auth";
import { DEFAULT_TIMEZONE, todayIn } from "./dates";

export type SessionUser = { id: string; name: string; email: string };

/** For route handlers, which answer 401 instead of redirecting. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  // Read headers first: it marks the page as dynamic before auth needs its secrets.
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) return null;
  const { id, name, email } = session.user;
  return { id, name, email };
});

export async function requireUser(): Promise<SessionUser> {
  return (await getSessionUser()) ?? redirect("/login");
}

export type Settings = Omit<typeof userSettings.$inferSelect, "userId" | "updatedAt">;
export type LibraryView = Settings["libraryView"];

const DEFAULT_SETTINGS: Settings = {
  timezone: DEFAULT_TIMEZONE,
  theme: "system",
  libraryView: "grid",
  defaultGoalType: null,
  defaultGoalTarget: null,
};

export const getSettings = cache(async (userId: string): Promise<Settings> => {
  const [row] = await db.select().from(userSettings).where(eq(userSettings.userId, userId));
  if (!row) return DEFAULT_SETTINGS;
  const { timezone, theme, libraryView, defaultGoalType, defaultGoalTarget } = row;
  return { timezone, theme, libraryView, defaultGoalType, defaultGoalTarget };
});

/** Today's calendar date for the user. */
export async function getToday(userId: string): Promise<string> {
  return todayIn((await getSettings(userId)).timezone);
}
