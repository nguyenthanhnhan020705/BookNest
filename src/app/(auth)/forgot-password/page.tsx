import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ForgotPasswordForm } from "@/features/auth/forms";
import { getSessionUser } from "@/lib/session";

export const metadata: Metadata = { title: "Quên mật khẩu" };

export default async function Page() {
  if (await getSessionUser()) redirect("/dashboard");
  return <ForgotPasswordForm />;
}
