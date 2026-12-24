import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SignOutButton } from "@/components/layout/nav";
import { Card, PageHeader } from "@/components/ui/display";
import { ExportSection } from "@/features/export/section";
import { PasswordForm, PreferencesForm, ProfileForm } from "@/features/settings/forms";
import { listTimezones } from "@/features/settings/service";
import { getSettings, requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Cài đặt" };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <h2 className="mb-4 text-xl font-semibold">{title}</h2>
      {children}
    </Card>
  );
}

export default async function SettingsPage() {
  const user = await requireUser();
  const settings = await getSettings(user.id);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Cài đặt" />
      <div className="space-y-6">
        <Section title="Hồ sơ"><ProfileForm name={user.name} email={user.email} /></Section>
        <Section title="Tùy chọn"><PreferencesForm settings={settings} timezones={listTimezones(settings.timezone)} /></Section>
        <Section title="Đổi mật khẩu"><PasswordForm /></Section>
        <Section title="Xuất dữ liệu"><ExportSection /></Section>
        <Section title="Phiên đăng nhập"><SignOutButton /></Section>
      </div>
    </div>
  );
}
