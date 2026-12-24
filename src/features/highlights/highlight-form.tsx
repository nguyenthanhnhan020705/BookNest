"use client";

import { useRouter } from "next/navigation";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/display";
import { DraftNotice } from "@/components/ui/draft-notice";
import { Field, FormError, Input, Textarea } from "@/components/ui/form";
import { BookSelect, TagInput } from "@/components/ui/pickers";
import { useDraft } from "@/components/ui/use-draft";
import { useSubmit } from "@/components/ui/use-submit";
import type { BookOption } from "@/features/books/options";
import { createHighlight, updateHighlight } from "./actions";
import { highlightSchema } from "./schema";

export type HighlightFormValues = {
  quote: string; bookId: string; source: string; page: string; comment: string;
  savedOn: string; tags: string[]; isFavorite: boolean;
};

export function HighlightForm({ id, version, draftKey, initial, books, tags }: {
  id?: string; version?: string; draftKey: string; initial: HighlightFormValues; books: BookOption[]; tags: { name: string }[];
}) {
  const router = useRouter();
  const { value, update, clear, discard, restored, outdated } = useDraft(draftKey, initial, version);
  const { submit, pending, error, fieldErrors } = useSubmit(
    highlightSchema,
    (input) => (id ? updateHighlight(id, input) : createHighlight(input)),
    {
      success: id ? "Đã lưu trích dẫn" : "Đã thêm trích dẫn",
      onSuccess: (saved) => { clear(); router.push(`/highlights/${saved.id}`); },
    },
  );

  return (
    <Card>
      <form noValidate className="space-y-5" onSubmit={(event) => { event.preventDefault(); void submit({ ...value, bookId: books.some((book) => book.id === value.bookId) ? value.bookId : "" }); }}>
        <DraftNotice show={restored} outdated={outdated} onDiscard={discard} />
        <Field label="Nội dung trích dẫn" required error={fieldErrors.quote} hint="Chép nguyên văn từ nguồn">
          {(props) => <Textarea {...props} rows={6} className="font-serif" value={value.quote} onChange={(e) => update({ quote: e.target.value })} />}
        </Field>
        <Field label="Suy nghĩ của tôi" error={fieldErrors.comment} hint="Bình luận bằng lời của bạn, hiển thị tách khỏi trích dẫn">
          {(props) => <Textarea {...props} rows={4} value={value.comment} onChange={(e) => update({ comment: e.target.value })} />}
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <BookSelect books={books} value={value.bookId} onChange={(bookId) => update({ bookId })} error={fieldErrors.bookId} />
          <Field label="Tác giả hoặc nguồn" error={fieldErrors.source}>
            {(props) => <Input {...props} value={value.source} onChange={(e) => update({ source: e.target.value })} />}
          </Field>
          <Field label="Số trang" error={fieldErrors.page}>
            {(props) => <Input {...props} type="number" inputMode="numeric" min={1} value={value.page} onChange={(e) => update({ page: e.target.value })} />}
          </Field>
          <Field label="Ngày lưu" required error={fieldErrors.savedOn}>
            {(props) => <Input {...props} type="date" value={value.savedOn} onChange={(e) => update({ savedOn: e.target.value })} />}
          </Field>
        </div>
        <TagInput value={value.tags} onChange={(next) => update({ tags: next })} suggestions={tags} error={fieldErrors.tags} />
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-accent" checked={value.isFavorite} onChange={(e) => update({ isFavorite: e.target.checked })} />
          Đánh dấu yêu thích
        </label>
        <FormError>{error}</FormError>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" pending={pending}>{pending ? "Đang lưu…" : "Lưu trích dẫn"}</Button>
          <ButtonLink variant="secondary" href={id ? `/highlights/${id}` : "/highlights"}>Hủy</ButtonLink>
        </div>
      </form>
    </Card>
  );
}
