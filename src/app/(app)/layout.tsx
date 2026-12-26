import type { ReactNode } from "react";
import { Header, Sidebar, TabBar } from "@/components/layout/nav";
import { KeepSignedIn } from "@/components/layout/keep-signed-in";
import { ThemeScript } from "@/components/layout/theme";
import { ReadingReminder } from "@/features/goals/reading-reminder";
import { getReminderData } from "@/features/goals/schedule-service";
import { getBookToContinue } from "@/features/reader/service";
import { getSettings, getToday, isSessionRefreshDue, requireUser } from "@/lib/session";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const { theme, timezone } = await getSettings(user.id);
  const reminder = await getReminderData(user.id, await getToday(user.id));
  const bookToRead = reminder && await getBookToContinue(user.id);
  return (
    <>
      <ThemeScript theme={theme} />
      {await isSessionRefreshDue() && <KeepSignedIn />}
      <a href="#content" className="sr-only z-50 rounded-lg bg-accent px-4 py-2 text-on-accent focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Bỏ qua điều hướng</a>
      <div className="flex max-lg:pb-(--tab-bar)">
        <Sidebar />
        <div className="min-w-0 flex-1">
          <Header name={user.name} />
          {reminder && <ReadingReminder userId={user.id} timezone={timezone} readHref={bookToRead ? `/library/${bookToRead}/read` : "/reading"} {...reminder} />}
          <main id="content" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
        </div>
      </div>
      <TabBar />
    </>
  );
}
