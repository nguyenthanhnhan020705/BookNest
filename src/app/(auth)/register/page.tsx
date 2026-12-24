import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/features/auth/forms";
import { getSessionUser } from "@/lib/session";

export const metadata: Metadata = { title: "Tạo tài khoản" };

export default async function Page() {
  if (await getSessionUser()) redirect("/dashboard");
  return <RegisterForm />;
}
