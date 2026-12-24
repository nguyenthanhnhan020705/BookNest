import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/display";
import { listBookOptions } from "@/features/books/options";
import { NoteForm } from "@/features/notes/note-form";
import { listTags, listTopics } from "@/features/taxonomy/service";
import { first, type SearchParams } from "@/lib/paging";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Viết ghi chú" };

export default async function NewNotePage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const [params, books, topics, tags] = await Promise.all([
    searchParams, listBookOptions(user.id), listTopics(user.id), listTags(user.id),
  ]);
  const bookId = books.find((book) => book.id === first(params.bookId))?.id ?? "";
  return (
    <>
      <PageHeader title="Viết ghi chú" />
      <NoteForm
        userId={user.id} books={books} topics={topics} tags={tags}
        initial={{
          title: "", content: "", type: "knowledge", sourceType: bookId ? "book" : "other", bookId,
          sourceTitle: "", sourceAuthor: "", sourceUrl: "", importance: "", topicIds: [], tags: [],
        }}
      />
    </>
  );
}
