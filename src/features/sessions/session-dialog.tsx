"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Field, FormError, Input, Textarea } from "@/components/ui/form";
import { BookSelect } from "@/components/ui/pickers";
import { useToast } from "@/components/ui/toast";
import { useSubmit } from "@/components/ui/use-submit";
import type { BookOption } from "@/features/books/options";
import type { SessionDraft } from "@/features/reader/timer";
import { createSession, deleteSession, updateSession } from "./actions";
import { sessionSchema } from "./schema";
import type { Session } from "./service";

type FormProps = {
  today: string;
  /** Set when editing. */
  session?: Session;
  /** The book of a new session. */
  book?: { id: string; totalPages: number | null; lastPage?: number };
  /** Lets an existing session move to another book. */
  books?: BookOption[];
  /** Values measured by the reader for a new session. */
  draft?: SessionDraft;
  /** Text of the note kept while the form is closed and opened again. */
  note?: string;
  onNoteChange?: (note: string) => void;
  /** Offers to throw the measured time away. */
  onDiscard?: () => void;
  /** Must be stable. */
  onPendingChange?: (pending: boolean) => void;
};

export function SessionForm({ today, session, book, books, draft, note, onNoteChange, onDiscard, onPendingChange, onSaved }: FormProps & { onSaved: () => void }) {
  const toast = useToast();
  const [bookId, setBookId] = useState(session?.bookId ?? book?.id ?? "");
  const totalPages = books?.find((b) => b.id === bookId)?.totalPages ?? (book?.id === bookId ? book.totalPages : null);
  const nextPage = (book?.lastPage ?? 0) + 1;
  const startPage = session?.startPage ?? draft?.startPage ?? (totalPages && nextPage > totalPages ? "" : nextPage);
  const { submit, pending, error, fieldErrors } = useSubmit(
    sessionSchema,
    (input) => (session ? updateSession(session.id, input) : createSession(input)),
    {
      success: "Đã lưu phiên đọc",
      onSuccess: ({ completed }) => {
        if (completed) toast("Bạn đã đọc hết cuốn sách này. Sách được chuyển sang Đã hoàn thành.");
        onSaved();
      },
    },
  );
  useEffect(() => { onPendingChange?.(pending); }, [pending, onPendingChange]);

  return (
    <form
      noValidate className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit({ ...Object.fromEntries(new FormData(event.currentTarget)), bookId }, event.currentTarget);
      }}
    >
      {books && <BookSelect books={books} value={bookId} onChange={setBookId} required label="Sách" error={fieldErrors.bookId} />}
      <Field label="Ngày đọc" required error={fieldErrors.readOn}>
        {(props) => <Input {...props} type="date" name="readOn" max={today} defaultValue={session?.readOn ?? draft?.readOn ?? today} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Từ trang" required error={fieldErrors.startPage} hint={draft && "Lấy theo trang PDF, hãy sửa nếu khác số trang in."}>
          {(props) => <Input {...props} type="number" inputMode="numeric" min={1} name="startPage" defaultValue={startPage} />}
        </Field>
        <Field label="Đến trang" required error={fieldErrors.endPage} hint={totalPages ? `Sách có ${totalPages} trang` : undefined}>
          {(props) => (
            <Input {...props} data-autofocus={(!session && !draft) || undefined} type="number" inputMode="numeric" min={1} max={totalPages ?? undefined} name="endPage" defaultValue={session?.endPage ?? draft?.endPage} />
          )}
        </Field>
      </div>
      <Field label="Thời lượng (phút)" error={fieldErrors.minutes}>
        {(props) => <Input {...props} type="number" inputMode="numeric" min={1} max={1440} name="minutes" defaultValue={session?.minutes ?? draft?.minutes ?? ""} />}
      </Field>
      <Field label="Ghi chú ngắn" error={fieldErrors.note}>
        {(props) => <Textarea {...props} rows={2} name="note" defaultValue={session?.note ?? note ?? ""} onChange={(event) => onNoteChange?.(event.target.value)} />}
      </Field>
      <FormError>{error}</FormError>
      <Button type="submit" className="w-full" pending={pending}>{pending ? "Đang lưu…" : "Lưu phiên đọc"}</Button>
      {onDiscard && (draft?.minutes ? (
        <ConfirmDialog
          trigger={(open) => <Button variant="ghost" className="w-full" disabled={pending} onClick={open}>Bỏ thời gian này</Button>}
          title={`Bỏ ${draft.minutes} phút vừa đọc?`} confirmLabel="Bỏ thời gian" successMessage="Đã bỏ thời gian đọc"
          description="Đồng hồ trở về 0 và thời gian này không được tính vào tiến độ hay mục tiêu."
          onConfirm={async () => ({ ok: true, data: null })} onDone={onDiscard}
        />
      ) : <Button variant="ghost" className="w-full" disabled={pending} onClick={onDiscard}>Bỏ thời gian này</Button>)}
    </form>
  );
}

export function AddSessionButton({ book, today, variant }: {
  book: NonNullable<FormProps["book"]>; today: string; variant?: "primary" | "secondary";
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}><Plus aria-hidden className="size-4" />Ghi phiên đọc</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Ghi phiên đọc">
        <SessionForm today={today} book={book} onSaved={() => setOpen(false)} />
      </Dialog>
    </>
  );
}

export function SessionActions({ session, books, today }: { session: Session; books: BookOption[]; today: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex shrink-0">
      <Button variant="ghost" size="icon" aria-label="Sửa phiên đọc" onClick={() => setOpen(true)}>
        <Pencil aria-hidden className="size-4" />
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Sửa phiên đọc">
        <SessionForm today={today} session={session} books={books} onSaved={() => setOpen(false)} />
      </Dialog>
      <ConfirmDialog
        trigger={(show) => (
          <Button variant="ghost" size="icon" aria-label="Xóa phiên đọc" onClick={show}><Trash2 aria-hidden className="size-4" /></Button>
        )}
        title="Xóa phiên đọc?"
        description={`Phiên đọc trang ${session.startPage}–${session.endPage} sẽ bị xóa và tiến độ sách được tính lại.`}
        successMessage="Đã xóa phiên đọc" onConfirm={() => deleteSession(session.id)}
      />
    </div>
  );
}
