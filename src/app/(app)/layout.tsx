import type { ReactNode } from "react";
import { Header, Sidebar } from "@/components/layout/nav";
import { ThemeScript } from "@/components/layout/theme";
import { ReadingReminder } from "@/features/goals/reading-reminder";
import { getReminderData } from "@/features/goals/schedule-service";
import { getSettings, getToday, requireUser } from "@/lib/session";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const { theme, timezone } = await getSettings(user.id);
  const reminder = await getReminderData(user.id, await getToday(user.id));
  return (
    <>
      <ThemeScript theme={theme} />
      <a href="#content" className="sr-only z-50 rounded-lg bg-accent px-4 py-2 text-on-accent focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Bỏ qua điều hướng</a>
      <div className="flex">
        <Sidebar />
        <div className="min-w-0 flex-1">
          <Header name={user.name} />
          {reminder && <ReadingReminder userId={user.id} timezone={timezone} {...reminder} />}
          <main id="content" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
        </div>
      </div>
    </>
  );
}
