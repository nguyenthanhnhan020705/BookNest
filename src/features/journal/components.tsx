"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { DraftNotice } from "@/components/ui/draft-notice";
import { Field, FormError, Input } from "@/components/ui/form";
import { MarkdownEditor } from "@/components/ui/markdown-editor";
import { BookSelect } from "@/components/ui/pickers";
import { useDraft } from "@/components/ui/use-draft";
import { useSubmit } from "@/components/ui/use-submit";
import { createJournalAction, deleteJournalAction, updateJournalAction } from "./actions";
import { journalSchema } from "./schema";

export type JournalFormValues = {
  title: string; entryDate: string; bookId: string; content: string; feelings: string; lessons: string;
};

export function JournalForm({ userId, id, version, initial, books }: {
  userId: string; id?: string; version?: string; initial: JournalFormValues; books: { id: string; title: string; author: string | null }[];
}) {
  const router = useRouter();
  const { value, update, clear, discard, restored, outdated } = useDraft(`draft:${userId}:journal:${id ?? "new"}`, initial, version);
  const { submit, pending, error, fieldErrors } = useSubmit(
    journalSchema,
    async (input) => (id ? updateJournalAction(id, input) : createJournalAction(input)),
    {
      success: id ? "Đã cập nhật nhật ký" : "Đã lưu nhật ký",
      onSuccess: (savedId) => { clear(); router.push(`/journal/${savedId}`); },
    },
  );
  return (
    <form noValidate className="max-w-3xl space-y-5" onSubmit={(event) => { event.preventDefault(); void submit({ ...value, bookId: books.some((book) => book.id === value.bookId) ? value.bookId : "" }); }}>
      <DraftNotice show={restored} outdated={outdated} onDiscard={discard} />
      <Field label="Tiêu đề" error={fieldErrors.title} hint="Để trống để tự tạo từ nội dung">
        {(props) => <Input {...props} maxLength={200} value={value.title} onChange={(e) => update({ title: e.target.value })} />}
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Ngày ghi nhận" required error={fieldErrors.entryDate}>
          {(props) => <Input {...props} type="date" value={value.entryDate} onChange={(e) => update({ entryDate: e.target.value })} />}
        </Field>
        <BookSelect books={books} value={value.bookId} error={fieldErrors.bookId} onChange={(bookId) => update({ bookId })} />
      </div>
      <MarkdownEditor label="Nội dung" required value={value.content} error={fieldErrors.content} onChange={(content) => update({ content })} />
      <MarkdownEditor label="Cảm nhận cá nhân" rows={4} value={value.feelings} error={fieldErrors.feelings} onChange={(feelings) => update({ feelings })} />
      <MarkdownEditor label="Bài học rút ra" rows={4} value={value.lessons} error={fieldErrors.lessons} onChange={(lessons) => update({ lessons })} />
      <FormError>{error}</FormError>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" pending={pending}>{pending ? "Đang lưu…" : "Lưu nhật ký"}</Button>
        <ButtonLink variant="secondary" href={id ? `/journal/${id}` : "/journal"}>Quay lại</ButtonLink>
      </div>
    </form>
  );
}

export function DeleteJournalButton({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      trigger={(open) => <Button variant="secondary" onClick={open}><Trash2 aria-hidden className="size-4" />Xóa</Button>}
      title="Xóa mục nhật ký?" successMessage="Đã xóa nhật ký"
      description={`“${title}” sẽ bị xóa vĩnh viễn. Sách liên quan không bị ảnh hưởng.`}
      onConfirm={() => deleteJournalAction(id)} onDone={() => router.replace("/journal")}
    />
  );
}
