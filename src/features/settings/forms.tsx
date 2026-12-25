"use client";

import { useRef, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select } from "@/components/ui/form";
import { useSubmit } from "@/components/ui/use-submit";
import { authClient, authErrorMessage } from "@/lib/auth-client";
import { GOAL_TYPE_LABELS, toOptions } from "@/lib/labels";
import type { ActionResult } from "@/lib/result";
import type { Settings } from "@/lib/session";
import { updateProfileAction, updateSettingsAction } from "./actions";
import { passwordSchema, profileSchema, settingsSchema } from "./schema";

const onSubmit = (submit: (input: unknown, form: HTMLFormElement) => void) => (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  submit(Object.fromEntries(new FormData(event.currentTarget)), event.currentTarget);
};

const save = (pending: boolean, label: string) => (
  <Button type="submit" pending={pending}>{pending ? "Đang lưu…" : label}</Button>
);

export function ProfileForm({ name, email }: { name: string; email: string }) {
  const { submit, pending, error, fieldErrors } = useSubmit(profileSchema, updateProfileAction, { success: "Đã lưu hồ sơ" });
  return (
    <form noValidate className="space-y-4" onSubmit={onSubmit(submit)}>
      <Field label="Tên hiển thị" required error={fieldErrors.name}>
        {(p) => <Input {...p} name="name" defaultValue={name} autoComplete="name" />}
      </Field>
      <div>
        <p className="text-sm font-medium">Email đăng nhập</p>
        <p className="text-muted [overflow-wrap:anywhere]">{email}</p>
      </div>
      <FormError>{error}</FormError>
      {save(pending, "Lưu hồ sơ")}
    </form>
  );
}

/** A script inserted during client navigation does not run, so apply the new theme directly. */
function applyTheme(theme: Settings["theme"]) {
  const page = window as Window & { __themeOff?: (() => void) | null };
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const apply = () => {
    document.documentElement.dataset.theme = theme === "system" ? (media.matches ? "dark" : "light") : theme;
  };
  page.__themeOff?.();
  page.__themeOff = null;
  apply();
  if (theme === "system") {
    media.addEventListener("change", apply);
    page.__themeOff = () => media.removeEventListener("change", apply);
  }
}

export function PreferencesForm({ settings, timezones }: { settings: Settings; timezones: string[] }) {
  const chosenTheme = useRef(settings.theme);
  const { submit, pending, error, fieldErrors } = useSubmit(settingsSchema, updateSettingsAction, {
    success: "Đã lưu tùy chọn", onSuccess: () => applyTheme(chosenTheme.current),
  });
  return (
    <form
      noValidate className="space-y-4"
      onSubmit={(event) => {
        chosenTheme.current = new FormData(event.currentTarget).get("theme") as Settings["theme"];
        onSubmit(submit)(event);
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Giao diện" error={fieldErrors.theme}>
          {(p) => (
            <Select
              {...p} name="theme" defaultValue={settings.theme}
              options={[{ value: "system", label: "Theo thiết bị" }, { value: "light", label: "Sáng" }, { value: "dark", label: "Tối" }]}
            />
          )}
        </Field>
        <Field label="Kiểu xem thư viện" error={fieldErrors.libraryView}>
          {(p) => (
            <Select
              {...p} name="libraryView" defaultValue={settings.libraryView}
              options={[{ value: "grid", label: "Lưới ảnh bìa" }, { value: "list", label: "Danh sách" }]}
            />
          )}
        </Field>
      </div>
      <Field label="Múi giờ" error={fieldErrors.timezone} hint="Quyết định khi nào một ngày mới bắt đầu trong mục tiêu và thống kê">
        {(p) => (
          <Select
            {...p} name="timezone" defaultValue={settings.timezone}
            options={timezones.map((zone) => ({ value: zone, label: zone.replaceAll("_", " ") }))}
          />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Loại mục tiêu mặc định" error={fieldErrors.defaultGoalType} hint="Chỉ điền sẵn khi bạn tạo mục tiêu mới">
          {(p) => (
            <Select
              {...p} name="defaultGoalType" defaultValue={settings.defaultGoalType ?? ""}
              placeholder="Không đặt sẵn" options={toOptions(GOAL_TYPE_LABELS)}
            />
          )}
        </Field>
        <Field label="Giá trị mặc định" error={fieldErrors.defaultGoalTarget}>
          {(p) => <Input {...p} name="defaultGoalTarget" type="number" inputMode="numeric" min={1} defaultValue={settings.defaultGoalTarget ?? ""} />}
        </Field>
      </div>
      <FormError>{error}</FormError>
      {save(pending, "Lưu tùy chọn")}
    </form>
  );
}

async function changePassword(input: { current: string; password: string }): Promise<ActionResult<null>> {
  const { error } = await authClient.changePassword({
    currentPassword: input.current, newPassword: input.password, revokeOtherSessions: true,
  });
  return error ? { ok: false, error: authErrorMessage(error) } : { ok: true, data: null };
}

export function PasswordForm() {
  const form = useRef<HTMLFormElement>(null);
  const { submit, pending, error, fieldErrors } = useSubmit(passwordSchema, changePassword, {
    success: "Đã đổi mật khẩu", onSuccess: () => form.current?.reset(),
  });
  return (
    <form ref={form} noValidate method="post" className="space-y-4" onSubmit={onSubmit(submit)}>
      <Field label="Mật khẩu hiện tại" required error={fieldErrors.current}>
        {(p) => <Input {...p} name="current" type="password" autoComplete="current-password" />}
      </Field>
      <Field label="Mật khẩu mới" required error={fieldErrors.password} hint="Ít nhất 8 ký tự">
        {(p) => <Input {...p} name="password" type="password" autoComplete="new-password" />}
      </Field>
      <Field label="Nhập lại mật khẩu mới" required error={fieldErrors.confirm}>
        {(p) => <Input {...p} name="confirm" type="password" autoComplete="new-password" />}
      </Field>
      <p className="text-sm text-muted">Các thiết bị khác đang đăng nhập sẽ bị đăng xuất.</p>
      <FormError>{error}</FormError>
      {save(pending, "Đổi mật khẩu")}
    </form>
  );
}
