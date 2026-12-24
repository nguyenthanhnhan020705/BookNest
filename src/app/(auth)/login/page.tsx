import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/features/auth/forms";
import { getSessionUser } from "@/lib/session";

export const metadata: Metadata = { title: "Đăng nhập" };

export default async function Page() {
  if (await getSessionUser()) redirect("/dashboard");
  return <LoginForm />;
}
