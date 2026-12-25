import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/display";
import { NewBookForm } from "@/features/books/new-book-form";
import { listGenres } from "@/features/books/service";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Thêm sách" };

export default async function NewBookPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader title="Thêm sách" description="Tác giả, mô tả và các thông tin khác có thể bổ sung sau." />
      <NewBookForm genres={await listGenres(user.id)} />
    </>
  );
}
