"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { ActionResult } from "@/lib/result";
import { Button } from "./button";
import { FormError } from "./form";
import { useToast } from "./toast";

/** Native modal dialog: focus is trapped and Escape closes it. */
export function Dialog({ open, onClose, title, children }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog?.open) {
      dialog?.showModal();
      // Otherwise the close button, which comes first, has the focus.
      dialog?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    }
    if (!open && dialog?.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref} aria-labelledby={titleId}
      onCancel={(event) => {
        // React also passes on the Escape of a dialog opened inside this one.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-line bg-surface p-5 text-ink shadow-xl"
    >
      {open && (
        <>
          <div className="mb-4 flex items-start justify-between gap-3">
            <h2 id={titleId} className="text-xl font-semibold [overflow-wrap:anywhere]">{title}</h2>
            <Button variant="ghost" size="icon" aria-label="Đóng" onClick={onClose}><X aria-hidden className="size-5" /></Button>
          </div>
          {children}
        </>
      )}
    </dialog>
  );
}

/**
 * Renders `trigger` and asks before running `onConfirm`. State the consequences in `description`.
 * `onDone` runs after success, for example to leave the page of a deleted record.
 */
export function ConfirmDialog({ trigger, title, description, confirmLabel = "Xóa", successMessage, onConfirm, onDone }: {
  trigger: (open: () => void) => ReactNode;
  title: string; description: ReactNode; confirmLabel?: string; successMessage: string;
  onConfirm: () => Promise<ActionResult<unknown>>; onDone?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const toast = useToast();

  async function confirm() {
    setPending(true);
    setError(undefined);
    try {
      const result = await onConfirm();
      if (!result.ok) return setError(result.error);
      setOpen(false);
      toast(successMessage);
      onDone?.();
    } catch {
      setError("Không kết nối được máy chủ. Vui lòng thử lại.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      {trigger(() => { setError(undefined); setOpen(true); })}
      <Dialog open={open} onClose={() => { if (!pending) setOpen(false); }} title={title}>
        <div className="space-y-4">
          <div className="text-muted [overflow-wrap:anywhere]">{description}</div>
          <FormError>{error}</FormError>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>Hủy</Button>
            <Button variant="danger" onClick={confirm} pending={pending}>{pending ? "Đang xử lý…" : confirmLabel}</Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
