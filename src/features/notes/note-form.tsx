"use client";

import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/display";
import { DraftNotice } from "@/components/ui/draft-notice";
import { Field, FormError, Input, Select } from "@/components/ui/form";
import { MarkdownEditor } from "@/components/ui/markdown-editor";
import { BookSelect } from "@/components/ui/pickers";
import { useDraft } from "@/components/ui/use-draft";
import { useHydrated } from "@/components/ui/use-hydrated";
import { useReturnTo } from "@/components/ui/use-return-to";
import { useSubmit } from "@/components/ui/use-submit";
import { IMPORTANCE_LABELS, NOTE_TYPE_LABELS, SOURCE_TYPE_LABELS, toOptions, type NoteType, type SourceType } from "@/lib/labels";
import { createNoteAction, updateNoteAction } from "./actions";
import { noteSchema } from "./schema";

export type NoteFormValues = {
  title: string; content: string; type: NoteType; sourceType: SourceType; bookId: string;
  sourceTitle: string; sourceAuthor: string; sourceUrl: string; importance: string;
};

export function NoteForm({ userId, noteId, version, initial, books }: {
  userId: string; noteId?: string; version?: string; initial: NoteFormValues;
  books: { id: string; title: string; author: string | null }[];
}) {
  const returnTo = useReturnTo();
  const ready = useHydrated();
  // A new note started from a book has its own draft, so it never ends up on the book of another one.
  const draftKey = `draft:${userId}:note:${noteId ?? (initial.bookId ? `new:${initial.bookId}` : "new")}`;
  const { value, update, clear, discard, restored, outdated } = useDraft(draftKey, initial, version);
  const { submit, pending, error, fieldErrors } = useSubmit(
    noteSchema,
    (input) => (noteId ? updateNoteAction(noteId, input) : createNoteAction(input)),
    {
      success: noteId ? "Đã lưu ghi chú" : "Đã tạo ghi chú",
      leaves: true, onSuccess: ({ id }, here) => { clear(); if (here) returnTo(`/vault/${id}`); },
    },
  );

  return (
    <form
      noValidate className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"
      onKeyDown={(event) => {
        if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey)) return;
        event.preventDefault();
        event.currentTarget.requestSubmit();
      }}
      onSubmit={(event) => {
        event.preventDefault();
        // A draft may name a book that has been deleted since. One from before topics and tags were hidden
        // still holds a copy of them, which must not replace what the note has now.
        void submit({
          ...value,
          bookId: books.some((book) => book.id === value.bookId) ? value.bookId : "",
          topicIds: undefined,
          tags: undefined,
        }, event.currentTarget);
      }}
    >
      {/* What is typed before React takes over would disappear. */}
      <fieldset disabled={!ready} className="contents">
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
          <Button type="submit" pending={pending} title="Ctrl + Enter">{pending ? "Đang lưu…" : "Lưu ghi chú"}</Button>
          <ButtonLink variant="secondary" href={noteId ? `/vault/${noteId}` : "/vault"}>Hủy</ButtonLink>
        </div>
      </div>
      </fieldset>
    </form>
  );
}
