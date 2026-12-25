import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/display";
import { listBookOptions } from "@/features/books/options";
import { loadNote } from "@/features/notes/load";
import { NoteForm } from "@/features/notes/note-form";

export const metadata: Metadata = { title: "Sửa ghi chú" };

export default async function EditNotePage({ params }: { params: Promise<{ id: string }> }) {
  const { user, note } = await loadNote((await params).id);
  return (
    <>
      <PageHeader title="Sửa ghi chú" />
      <NoteForm
        userId={user.id} noteId={note.id} version={note.updatedAt.toISOString()} books={await listBookOptions(user.id)}
        initial={{
          title: note.title, content: note.content, type: note.type, sourceType: note.sourceType, bookId: note.bookId ?? "",
          sourceTitle: note.sourceTitle ?? "", sourceAuthor: note.sourceAuthor ?? "", sourceUrl: note.sourceUrl ?? "",
          importance: note.importance ? String(note.importance) : "",
        }}
      />
    </>
  );
}
