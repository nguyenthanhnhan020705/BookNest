import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/display";
import { BookForm } from "@/features/books/book-form";
import { loadBook } from "@/features/books/load";
import { listGenres } from "@/features/books/service";
import { listTopics } from "@/features/taxonomy/service";
import { getToday } from "@/lib/session";

export const metadata: Metadata = { title: "Sửa thông tin sách" };

export default async function EditBookPage({ params }: { params: Promise<{ id: string }> }) {
  const { user, book } = await loadBook((await params).id);
  const [topics, genres, today] = await Promise.all([listTopics(user.id), listGenres(user.id), getToday(user.id)]);
  return (
    <>
      <PageHeader title="Sửa thông tin sách" description={book.title} />
      <BookForm book={book} topics={topics} genres={genres} today={today} />
    </>
  );
}
