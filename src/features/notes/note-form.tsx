"use client";

import { useRouter } from "next/navigation";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/display";
import { DraftNotice } from "@/components/ui/draft-notice";
import { Field, FormError, Input, Select } from "@/components/ui/form";
import { MarkdownEditor } from "@/components/ui/markdown-editor";
import { BookSelect, TagInput, TopicPicker } from "@/components/ui/pickers";
import { useDraft } from "@/components/ui/use-draft";
import { useSubmit } from "@/components/ui/use-submit";
import { IMPORTANCE_LABELS, NOTE_TYPE_LABELS, SOURCE_TYPE_LABELS, toOptions, type NoteType, type SourceType } from "@/lib/labels";
import { createNoteAction, updateNoteAction } from "./actions";
import { noteSchema } from "./schema";

export type NoteFormValues = {
  title: string; content: string; type: NoteType; sourceType: SourceType; bookId: string;
  sourceTitle: string; sourceAuthor: string; sourceUrl: string; importance: string; topicIds: string[]; tags: string[];
};

export function NoteForm({ userId, noteId, version, initial, books, topics, tags }: {
  userId: string; noteId?: string; version?: string; initial: NoteFormValues;
  books: { id: string; title: string; author: string | null }[];
  topics: { id: string; name: string }[]; tags: { name: string }[];
}) {
  const router = useRouter();
  const { value, update, clear, discard, restored, outdated } = useDraft(`draft:${userId}:note:${noteId ?? "new"}`, initial, version);
  const { submit, pending, error, fieldErrors } = useSubmit(
    noteSchema,
    (input) => (noteId ? updateNoteAction(noteId, input) : createNoteAction(input)),
    {
      success: noteId ? "Đã lưu ghi chú" : "Đã tạo ghi chú",
      onSuccess: ({ id }) => { clear(); router.push(`/vault/${id}`); },
    },
  );

  return (
    <form
      noValidate className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"
      onSubmit={(event) => {
        event.preventDefault();
        // A draft may still name a topic or book that has been deleted since.
        void submit({
          ...value,
          bookId: books.some((book) => book.id === value.bookId) ? value.bookId : "",
          topicIds: value.topicIds.filter((id) => topics.some((topic) => topic.id === id)),
        });
      }}
    >
      <div className="min-w-0 space-y-5">
        <DraftNotice show={restored} outdated={outdated} onDiscard={discard} />
        <Field label="Tiêu đề" required error={fieldErrors.title}>
          {(props) => <Input {...props} value={value.title} maxLength={300} onChange={(e) => update({ title: e.target.value })} />}
        </Field>
        <p className="rounded-lg bg-sunken px-3 py-2 text-sm">
          Đặt dấu <code className="font-semibold">&gt;</code> ở đầu dòng cho câu trích nguyên văn, và viết phần diễn giải của bạn ở dòng thường,
          để sau này phân biệt được đâu là lời tác giả.
        </p>
        <MarkdownEditor
          label="Nội dung" required rows={18} value={value.content} error={fieldErrors.content}
          placeholder={"> Câu trích nguyên văn\n\nĐiều mình hiểu…"} onChange={(content) => update({ content })}
        />
      </div>
      <div className="min-w-0 space-y-5">
        <Card className="space-y-4">
          <Field label="Loại ghi chú" error={fieldErrors.type}>
            {(props) => (
              <Select {...props} value={value.type} options={toOptions(NOTE_TYPE_LABELS)} onChange={(e) => update({ type: e.target.value as NoteType })} />
            )}
          </Field>
          <Field label="Mức độ quan trọng" error={fieldErrors.importance}>
            {(props) => (
              <Select
                {...props} value={value.importance} placeholder="Không đặt" onChange={(e) => update({ importance: e.target.value })}
                options={Object.entries(IMPORTANCE_LABELS).map(([key, label]) => ({ value: key, label }))}
              />
            )}
          </Field>
          <TopicPicker topics={topics} value={value.topicIds} error={fieldErrors.topicIds} onChange={(topicIds) => update({ topicIds })} />
          <TagInput
            value={value.tags} suggestions={tags} onChange={(next) => update({ tags: next })}
            error={Object.entries(fieldErrors).find(([key]) => key.startsWith("tags"))?.[1]}
          />
        </Card>
        <Card className="space-y-4">
          <Field label="Nguồn kiến thức" error={fieldErrors.sourceType}>
            {(props) => (
              <Select {...props} value={value.sourceType} options={toOptions(SOURCE_TYPE_LABELS)} onChange={(e) => update({ sourceType: e.target.value as SourceType })} />
            )}
          </Field>
          <BookSelect
            books={books} value={value.bookId} error={fieldErrors.bookId}
            onChange={(bookId) => update(bookId ? { bookId, sourceType: "book" } : { bookId })}
          />
          <Field label="Tên tài liệu" error={fieldErrors.sourceTitle}>
            {(props) => <Input {...props} value={value.sourceTitle} maxLength={300} onChange={(e) => update({ sourceTitle: e.target.value })} />}
          </Field>
          <Field label="Tác giả hoặc đơn vị phát hành" error={fieldErrors.sourceAuthor}>
            {(props) => <Input {...props} value={value.sourceAuthor} maxLength={200} onChange={(e) => update({ sourceAuthor: e.target.value })} />}
          </Field>
          <Field label="Đường dẫn nguồn" error={fieldErrors.sourceUrl}>
            {(props) => (
              <Input {...props} type="url" placeholder="https://…" value={value.sourceUrl} onChange={(e) => update({ sourceUrl: e.target.value })} />
            )}
          </Field>
        </Card>
      </div>
      <div className="space-y-3 lg:col-span-2">
        <FormError>{error}</FormError>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" pending={pending}>{pending ? "Đang lưu…" : "Lưu ghi chú"}</Button>
          <ButtonLink variant="secondary" href={noteId ? `/vault/${noteId}` : "/vault"}>Hủy</ButtonLink>
        </div>
      </div>
    </form>
  );
}
