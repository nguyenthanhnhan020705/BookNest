"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useImperativeHandle, type Ref } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { DraftNotice } from "@/components/ui/draft-notice";
import { Field, FormError, Input, Textarea } from "@/components/ui/form";
import { useDraft } from "@/components/ui/use-draft";
import { useSubmit } from "@/components/ui/use-submit";
import { createHighlight } from "@/features/highlights/actions";
import { highlightSchema } from "@/features/highlights/schema";
import { todayIn } from "@/lib/dates";
import { quotePage, type Passage } from "./passage";

export type SavedQuote = { id: string; quote: string; page: number | null };
export type QuotePanelHandle = { fill(passage: Passage): void };

const EMPTY = { quote: "", page: "", comment: "" };

/** Beside the book on wide screens, over its lower part on others, so that marking text never moves the page there. */
export function QuotePanel({ ref, open, onClose, userId, book, timezone, page, quotes }: {
  ref: Ref<QuotePanelHandle>; open: boolean; onClose: () => void; userId: string;
  book: { id: string; title: string; totalPages: number | null }; timezone: string;
  /** The page on screen, for a quote typed by hand. */ page: number; quotes: SavedQuote[];
}) {
  const { value, update, discard, restored } = useDraft(`draft:${userId}:highlight:reader:${book.id}`, EMPTY);
  const { submit, pending, error, fieldErrors } = useSubmit(highlightSchema, createHighlight, {
    success: "Đã thêm trích dẫn", onSuccess: discard,
  });

  useImperativeHandle(ref, () => ({
    // While saving, the form still belongs to the quote being saved.
    fill: (passage) => { if (!pending) update({ quote: passage.text, page: quotePage(passage.page, book.totalPages) }); },
  }), [update, pending, book.totalPages]);

  return (
    <aside
      id="quote-panel" aria-label="Trích dẫn" hidden={!open}
      className={cn(
        "absolute inset-x-0 bottom-0 z-10 max-h-[60%] space-y-3 overflow-y-auto border-t border-line bg-surface p-4 shadow-lg",
        "lg:static lg:max-h-none lg:w-80 lg:shrink-0 lg:border-l lg:border-t-0 lg:shadow-none",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Trích dẫn</h2>
        <Button variant="ghost" size="icon" aria-label="Đóng trích dẫn" onClick={onClose}><X aria-hidden className="size-5" /></Button>
      </div>
      <form
        noValidate className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void submit({ ...value, bookId: book.id, savedOn: todayIn(timezone), tags: [], isFavorite: false });
        }}
      >
        <DraftNotice show={restored} onDiscard={discard} />
        <Field label="Nội dung trích dẫn" required error={fieldErrors.quote} hint="Bôi đen trong sách để tự điền; trang scan thì gõ tay.">
          {(props) => (
            <Textarea
              {...props} rows={4} className="font-serif" disabled={pending} value={value.quote}
              onChange={(event) => update({
                quote: event.target.value, ...(!value.quote && !value.page && { page: quotePage(page, book.totalPages) }),
              })}
            />
          )}
        </Field>
        <p className="text-sm [overflow-wrap:anywhere]"><span className="text-muted">Sách liên quan: </span><span className="font-medium">{book.title}</span></p>
        <Field label="Số trang" error={fieldErrors.page} hint="Theo trang PDF, sửa nếu khác sách in.">
          {(props) => <Input {...props} type="number" inputMode="numeric" min={1} disabled={pending} value={value.page} onChange={(event) => update({ page: event.target.value })} />}
        </Field>
        <Field label="Suy nghĩ của tôi" error={fieldErrors.comment}>
          {(props) => <Textarea {...props} rows={2} placeholder="Không bắt buộc" disabled={pending} value={value.comment} onChange={(event) => update({ comment: event.target.value })} />}
        </Field>
        <FormError>{error}</FormError>
        <Button type="submit" pending={pending} className="w-full">{pending ? "Đang lưu…" : "Lưu trích dẫn"}</Button>
      </form>
      {quotes.length > 0 && (
        <section aria-label="Trích dẫn đã lưu" className="border-t border-line pt-4">
          <h3 className="font-semibold">Đã lưu từ sách này ({quotes.length})</h3>
          <ul className="divide-y divide-line">
            {quotes.map((item) => (
              <li key={item.id} className="py-2 text-sm">
                <Link href={`/highlights/${item.id}`} className="line-clamp-3 font-serif [overflow-wrap:anywhere] hover:underline">“{item.quote}”</Link>
                {item.page && <p className="text-muted">Trang {item.page}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  );
}
