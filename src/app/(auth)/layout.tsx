import type { ReactNode } from "react";
import { Brand } from "@/components/layout/nav";
import { ThemeScript } from "@/components/layout/theme";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <ThemeScript theme="system" />
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center gap-1 text-center">
          <Brand />
          <p className="text-muted">Không gian đọc sách và tri thức của riêng bạn</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8">{children}</div>
      </div>
    </main>
  );
}
