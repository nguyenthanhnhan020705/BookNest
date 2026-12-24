import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { ResetPasswordForm } from "@/features/auth/forms";
import { first, type SearchParams } from "@/lib/paging";

export const metadata: Metadata = { title: "Đặt mật khẩu mới", referrer: "no-referrer" };

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const token = first((await searchParams).token);
  if (token) return <ResetPasswordForm token={token} />;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Liên kết không còn hiệu lực</h1>
      <p>Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.</p>
      <ButtonLink href="/forgot-password">Yêu cầu liên kết mới</ButtonLink>
    </div>
  );
}
