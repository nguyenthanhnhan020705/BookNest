import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/display";
import { listBookOptions } from "@/features/books/options";
import { loadNote } from "@/features/notes/load";
import { NoteForm } from "@/features/notes/note-form";
import { listTags, listTopics } from "@/features/taxonomy/service";

export const metadata: Metadata = { title: "Sửa ghi chú" };

export default async function EditNotePage({ params }: { params: Promise<{ id: string }> }) {
  const { user, note } = await loadNote((await params).id);
  const [books, topics, tags] = await Promise.all([listBookOptions(user.id), listTopics(user.id), listTags(user.id)]);
  return (
    <>
      <PageHeader title="Sửa ghi chú" />
      <NoteForm
        userId={user.id} noteId={note.id} version={note.updatedAt.toISOString()} books={books} topics={topics} tags={tags}
        initial={{
          title: note.title, content: note.content, type: note.type, sourceType: note.sourceType, bookId: note.bookId ?? "",
          sourceTitle: note.sourceTitle ?? "", sourceAuthor: note.sourceAuthor ?? "", sourceUrl: note.sourceUrl ?? "",
          importance: note.importance ? String(note.importance) : "",
          topicIds: note.topics.map((topic) => topic.id), tags: note.tags.map((tag) => tag.name),
        }}
      />
    </>
  );
}
