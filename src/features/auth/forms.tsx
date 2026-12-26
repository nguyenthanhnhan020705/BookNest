"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import type { z } from "zod";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/form";
import { useHydrated } from "@/components/ui/use-hydrated";
import { authClient, authErrorMessage } from "@/lib/auth-client";
import { fieldErrorsOf } from "@/lib/validation";
import { forgotSchema, loginSchema, registerSchema, resetSchema } from "./schema";

type AuthResult = { error: { code?: string; status?: number } | null };
type FieldSpec = { name: string; label: string; type: string; autoComplete: string; hint?: string };

const EMAIL: FieldSpec = { name: "email", label: "Email", type: "email", autoComplete: "email" };
const NEW_PASSWORD: FieldSpec = {
  name: "password", label: "Mật khẩu", type: "password", autoComplete: "new-password", hint: "Ít nhất 8 ký tự",
};

function AuthForm<S extends z.ZodType>({ title, schema, fields, submitLabel, leaves = false, onSubmit, children }: {
  title: string; schema: S; fields: FieldSpec[]; submitLabel: string;
  /** Success loads another page: the form stays busy until then. */ leaves?: boolean;
  onSubmit: (values: z.output<S>) => Promise<AuthResult>; children?: ReactNode;
}) {
  const ready = useHydrated();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  return (
    <form
      noValidate method="post" className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const parsed = schema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
        setError(undefined);
        setFieldErrors(parsed.success ? {} : fieldErrorsOf(parsed.error));
        if (!parsed.success) return;
        setPending(true);
        let leaving = false;
        try {
          const result = await onSubmit(parsed.data);
          if (result.error) setError(authErrorMessage(result.error));
          else leaving = leaves;
        } catch {
          setError("Không kết nối được máy chủ. Vui lòng thử lại.");
        } finally {
          if (!leaving) setPending(false);
        }
      }}
    >
      <h1 className="text-2xl font-semibold">{title}</h1>
      {fields.map(({ name, label, hint, ...input }) => (
        <Field key={name} label={label} hint={hint} error={fieldErrors[name]}>
          {(props) => <Input {...props} {...input} name={name} />}
        </Field>
      ))}
      <FormError>{error}</FormError>
      <Button type="submit" className="w-full" disabled={!ready} pending={pending}>{pending ? "Đang xử lý…" : submitLabel}</Button>
      {children}
    </form>
  );
}

const link = "font-medium text-accent underline";

/** A full page load, so the account's theme applies and nothing cached before sign-in is reused. */
// eslint-disable-next-line @next/next/no-location-assign-relative-destination
const enterApp = () => window.location.assign("/dashboard");

export function LoginForm() {
  return (
    <AuthForm
      title="Đăng nhập" schema={loginSchema} submitLabel="Đăng nhập" leaves
      fields={[EMAIL, { name: "password", label: "Mật khẩu", type: "password", autoComplete: "current-password" }]}
      onSubmit={async (values) => {
        const result = await authClient.signIn.email(values);
        if (!result.error) enterApp();
        return result;
      }}
    >
      <div className="flex flex-wrap justify-between gap-2 text-sm">
        <Link className={link} href="/forgot-password">Quên mật khẩu?</Link>
        <Link className={link} href="/register">Tạo tài khoản</Link>
      </div>
    </AuthForm>
  );
}

export function RegisterForm() {
  return (
    <AuthForm
      title="Tạo tài khoản" schema={registerSchema} submitLabel="Đăng ký" leaves
      fields={[{ name: "name", label: "Tên hiển thị", type: "text", autoComplete: "name" }, EMAIL, NEW_PASSWORD]}
      onSubmit={async (values) => {
        const result = await authClient.signUp.email(values);
        if (!result.error) enterApp();
        return result;
      }}
    >
      <p className="text-sm">Đã có tài khoản? <Link className={link} href="/login">Đăng nhập</Link></p>
    </AuthForm>
  );
}

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  if (sent) {
    return (
      <div role="status" className="space-y-4">
        <h1 className="text-2xl font-semibold">Kiểm tra email của bạn</h1>
        <p>Nếu email này đã đăng ký, bạn sẽ nhận được liên kết đặt lại mật khẩu, có hiệu lực trong 1 giờ.</p>
        <ButtonLink href="/login" variant="secondary">Về trang đăng nhập</ButtonLink>
      </div>
    );
  }
  return (
    <AuthForm
      title="Quên mật khẩu" schema={forgotSchema} submitLabel="Gửi liên kết đặt lại" fields={[EMAIL]}
      onSubmit={async ({ email }) => {
        const result = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
        if (!result.error) setSent(true);
        return result;
      }}
    >
      <Link className={`${link} text-sm`} href="/login">Về trang đăng nhập</Link>
    </AuthForm>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [done, setDone] = useState(false);
  if (done) {
    return (
      <div role="status" className="space-y-4">
        <h1 className="text-2xl font-semibold">Đã đổi mật khẩu</h1>
        <p>Các phiên đăng nhập cũ đã bị đăng xuất. Hãy đăng nhập bằng mật khẩu mới.</p>
        <ButtonLink href="/login">Đăng nhập</ButtonLink>
      </div>
    );
  }
  return (
    <AuthForm
      title="Đặt mật khẩu mới" schema={resetSchema} submitLabel="Đổi mật khẩu"
      fields={[
        { ...NEW_PASSWORD, label: "Mật khẩu mới" },
        { name: "confirm", label: "Nhập lại mật khẩu mới", type: "password", autoComplete: "new-password" },
      ]}
      onSubmit={async ({ password }) => {
        const result = await authClient.resetPassword({ newPassword: password, token });
        if (!result.error) setDone(true);
        return result;
      }}
    />
  );
}
