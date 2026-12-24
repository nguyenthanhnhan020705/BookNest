import type { ReactNode } from "react";
import { Header, Sidebar } from "@/components/layout/nav";
import { ThemeScript } from "@/components/layout/theme";
import { getSettings, requireUser } from "@/lib/session";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const { theme } = await getSettings(user.id);
  return (
    <>
      <ThemeScript theme={theme} />
      <a href="#content" className="sr-only z-50 rounded-lg bg-accent px-4 py-2 text-on-accent focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Bỏ qua điều hướng</a>
      <div className="flex">
        <Sidebar />
        <div className="min-w-0 flex-1">
          <Header name={user.name} />
          <main id="content" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
        </div>
      </div>
    </>
  );
}
