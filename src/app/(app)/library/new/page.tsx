import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/display";
import { BookForm } from "@/features/books/book-form";
import { listGenres } from "@/features/books/service";
import { listTopics } from "@/features/taxonomy/service";
import { getToday, requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Thêm sách" };

export default async function NewBookPage() {
  const user = await requireUser();
  const [topics, genres, today] = await Promise.all([listTopics(user.id), listGenres(user.id), getToday(user.id)]);
  return (
    <>
      <PageHeader title="Thêm sách" description="Chỉ cần tên sách, những thông tin khác có thể bổ sung sau. Thêm xong, bạn tải file PDF lên ở trang của sách để đọc." />
      <BookForm topics={topics} genres={genres} today={today} />
    </>
  );
}
