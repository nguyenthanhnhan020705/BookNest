import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-[60dvh] place-items-center p-6 text-center">
      <div>
        <h1 className="text-2xl font-semibold">Không tìm thấy trang</h1>
        <p className="mb-5 mt-2 text-muted">Nội dung này không tồn tại hoặc đã bị xóa.</p>
        <ButtonLink href="/dashboard">Về trang tổng quan</ButtonLink>
      </div>
    </main>
  );
}
