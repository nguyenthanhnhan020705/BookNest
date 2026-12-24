"use client";

import { Link2, Pencil, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Field, FormError, Input, Textarea } from "@/components/ui/form";
import { useSubmit } from "@/components/ui/use-submit";
import { NOTE_TYPE_LABELS } from "@/lib/labels";
import { createLinkAction, deleteLinkAction, searchLinkCandidatesAction, updateLinkReasonAction } from "./actions";
import { linkReasonSchema, linkSchema } from "./schema";
import type { NoteRef } from "./service";

const REASON_LABEL = "Vì sao hai ghi chú này liên quan?";

function NoteChooser({ noteId, value, onChange, error }: {
  noteId: string; value: string; onChange: (id: string) => void; error?: string;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<NoteRef[]>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const found = await searchLinkCandidatesAction(noteId, query);
        if (!current) return;
        setResults(found);
        setFailed(false);
      } catch {
        if (current) setFailed(true);
      }
    }, query ? 300 : 0);
    return () => { current = false; clearTimeout(timer); };
  }, [noteId, query]);

  return (
    <div className="space-y-2">
      <Field label="Tìm ghi chú" error={error} hint="Tìm theo tiêu đề hoặc nội dung, không cần gõ dấu">
        {(props) => (
          <Input
            {...props} type="search" value={query} autoComplete="off"
            onChange={(event) => { setQuery(event.target.value); onChange(""); }}
            onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }}
          />
        )}
      </Field>
      <div aria-live="polite" className="text-sm text-muted">
        {failed && <p className="text-danger">Chưa tìm được. Hãy kiểm tra kết nối rồi gõ lại.</p>}
        {!failed && !results && <p>Đang tìm…</p>}
        {!failed && results?.length === 0 && (
          <p>{query.trim() ? "Không có ghi chú nào khớp." : "Không còn ghi chú nào để liên kết."}</p>
        )}
      </div>
      {!failed && results && results.length > 0 && (
        <fieldset className="max-h-60 space-y-1 overflow-y-auto">
          <legend className="sr-only">Chọn ghi chú</legend>
          {results.map((note) => (
            <label key={note.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-sunken has-checked:bg-accent-soft">
              <input type="radio" name="otherId" className="accent-accent" checked={value === note.id} onChange={() => onChange(note.id)} />
              <span className="min-w-0">
                <span className="block font-medium [overflow-wrap:anywhere]">{note.title}</span>
                <span className="text-xs text-muted">{NOTE_TYPE_LABELS[note.type]}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}

function AddLinkForm({ noteId, onClose }: { noteId: string; onClose: () => void }) {
  const [otherId, setOtherId] = useState("");
  const [reason, setReason] = useState("");
  const { submit, pending, error, fieldErrors } = useSubmit(linkSchema, createLinkAction, {
    success: "Đã liên kết hai ghi chú", onSuccess: onClose,
  });
  return (
    <form noValidate className="space-y-4" onSubmit={(event) => { event.preventDefault(); void submit({ noteId, otherId, reason }); }}>
      <NoteChooser noteId={noteId} value={otherId} onChange={setOtherId} error={fieldErrors.otherId} />
      <Field label={REASON_LABEL} hint="Không bắt buộc" error={fieldErrors.reason}>
        {(props) => <Textarea {...props} rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />}
      </Field>
      <FormError>{error}</FormError>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={pending}>Hủy</Button>
        <Button type="submit" pending={pending}>{pending ? "Đang lưu…" : "Liên kết"}</Button>
      </div>
    </form>
  );
}

export function AddLinkButton({ noteId }: { noteId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}><Link2 aria-hidden className="size-4" />Thêm liên kết</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Liên kết với ghi chú khác">
        <AddLinkForm noteId={noteId} onClose={() => setOpen(false)} />
      </Dialog>
    </>
  );
}

function ReasonForm({ linkId, initial, onClose }: { linkId: string; initial: string; onClose: () => void }) {
  const [reason, setReason] = useState(initial);
  const { submit, pending, error, fieldErrors } = useSubmit(
    linkReasonSchema, (input) => updateLinkReasonAction(linkId, input), { success: "Đã lưu lý do liên kết", onSuccess: onClose },
  );
  return (
    <form noValidate className="space-y-4" onSubmit={(event) => { event.preventDefault(); void submit({ reason }); }}>
      <Field label={REASON_LABEL} error={fieldErrors.reason}>
        {(props) => <Textarea {...props} rows={4} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />}
      </Field>
      <FormError>{error}</FormError>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={pending}>Hủy</Button>
        <Button type="submit" pending={pending}>{pending ? "Đang lưu…" : "Lưu"}</Button>
      </div>
    </form>
  );
}

/** `title` names the link for screen readers, since a page shows many of these buttons. */
export function LinkActions({ linkId, reason, title }: { linkId: string; reason: string | null; title: string }) {
  const [editing, setEditing] = useState(false);
  return (
    <div className="flex shrink-0">
      <Button variant="ghost" size="icon" aria-label={`Sửa lý do liên kết: ${title}`} onClick={() => setEditing(true)}>
        <Pencil aria-hidden className="size-4" />
      </Button>
      <Dialog open={editing} onClose={() => setEditing(false)} title="Lý do liên kết">
        <ReasonForm linkId={linkId} initial={reason ?? ""} onClose={() => setEditing(false)} />
      </Dialog>
      <ConfirmDialog
        title="Gỡ liên kết?" confirmLabel="Gỡ liên kết" successMessage="Đã gỡ liên kết"
        description="Liên kết và lý do đã ghi sẽ bị xóa. Hai ghi chú vẫn được giữ nguyên."
        onConfirm={() => deleteLinkAction(linkId)}
        trigger={(open) => (
          <Button variant="ghost" size="icon" aria-label={`Gỡ liên kết: ${title}`} onClick={open}><Trash2 aria-hidden className="size-4" /></Button>
        )}
      />
    </div>
  );
}
