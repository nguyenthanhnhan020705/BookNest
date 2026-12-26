"use client";

import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/display";
import { DraftNotice } from "@/components/ui/draft-notice";
import { Field, FormError, Input, Textarea } from "@/components/ui/form";
import { BookSelect } from "@/components/ui/pickers";
import { useDraft } from "@/components/ui/use-draft";
import { useReturnTo } from "@/components/ui/use-return-to";
import { useSubmit } from "@/components/ui/use-submit";
import type { BookOption } from "@/features/books/options";
import { updateHighlight } from "./actions";
import { highlightSchema } from "./schema";

export type HighlightFormValues = {
  quote: string; bookId: string; source: string; page: string; comment: string;
  savedOn: string; isFavorite: boolean;
};

export function HighlightForm({ id, version, draftKey, initial, books }: {
  id: string; version: string; draftKey: string; initial: HighlightFormValues; books: BookOption[];
}) {
  const returnTo = useReturnTo();
  const { value, update, clear, discard, restored, outdated } = useDraft(draftKey, initial, version);
  const { submit, pending, error, fieldErrors } = useSubmit(
    highlightSchema,
    (input) => updateHighlight(id, input),
    {
      success: "Đã lưu trích dẫn",
      leaves: true, onSuccess: (saved, here) => { clear(); if (here) returnTo(`/highlights/${saved.id}`); },
    },
  );

  return (
    <Card>
      <form
        noValidate className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          // A draft may name a book that has been deleted since. One from before tags were hidden still
          // holds a copy of them, which must not replace what the quote has now.
          void submit({ ...value, bookId: books.some((book) => book.id === value.bookId) ? value.bookId : "", tags: undefined }, event.currentTarget);
        }}
      >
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
            {(props) => <Input {...props} name="page" type="number" inputMode="numeric" min={1} value={value.page} onChange={(e) => update({ page: e.target.value })} />}
          </Field>
          <Field label="Ngày lưu" required error={fieldErrors.savedOn}>
            {(props) => <Input {...props} name="savedOn" type="date" value={value.savedOn} onChange={(e) => update({ savedOn: e.target.value })} />}
          </Field>
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-accent" checked={value.isFavorite} onChange={(e) => update({ isFavorite: e.target.checked })} />
          Đánh dấu yêu thích
        </label>
        <FormError>{error}</FormError>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" pending={pending}>{pending ? "Đang lưu…" : "Lưu trích dẫn"}</Button>
          <ButtonLink variant="secondary" href={`/highlights/${id}`}>Hủy</ButtonLink>
        </div>
      </form>
    </Card>
  );
}
