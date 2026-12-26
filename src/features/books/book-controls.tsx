"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Select } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { BOOK_STATUS_LABELS, toOptions, type BookStatus } from "@/lib/labels";
import { deleteBook, setBookStatus } from "./actions";
import type { RelatedContent } from "./service";

/** Arrow keys pass through every status on the way to the wanted one. */
const KEYBOARD_DELAY_MS = 1000;

export function StatusSelect({ id, status }: { id: string; status: BookStatus }) {
  const [shown, setShown] = useOptimistic(status);
  const [, startTransition] = useTransition();
  /** Chosen with the keyboard and not saved yet. */
  const [picked, setPicked] = useState<BookStatus | null>(null);
  const byKeyboard = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const [target, setTarget] = useState<BookStatus>("reading");
  const toast = useToast();

  function change(next: BookStatus) {
    startTransition(async () => {
      setShown(next);
      try {
        const result = await setBookStatus(id, next);
        if (result.ok) toast("Đã đổi trạng thái");
        else toast(result.error, "error");
      } catch {
        toast("Không kết nối được máy chủ. Vui lòng thử lại.", "error");
      }
    });
  }

  function commit(next: BookStatus, confirm: () => void) {
    clearTimeout(timer.current);
    setPicked(null);
    if (next === shown) return;
    if (status !== "completed") return change(next);
    // The finish date feeds goals and charts, so losing it needs a confirmation.
    setTarget(next);
    confirm();
  }

  return (
    <ConfirmDialog
      trigger={(open) => (
        <Select
          aria-label="Trạng thái đọc" value={picked ?? shown} options={toOptions(BOOK_STATUS_LABELS)}
          onPointerDown={() => { byKeyboard.current = false; }} onKeyDown={() => { byKeyboard.current = true; }}
          onChange={(event) => {
            const next = event.target.value as BookStatus;
            if (!byKeyboard.current) return commit(next, open);
            setPicked(next);
            clearTimeout(timer.current);
            timer.current = setTimeout(() => commit(next, open), KEYBOARD_DELAY_MS);
          }}
          onBlur={() => { if (picked) commit(picked, open); }}
        />
      )}
      title="Đổi trạng thái sách đã hoàn thành?" confirmLabel="Đổi trạng thái" successMessage="Đã đổi trạng thái"
      description={`Sách sẽ chuyển sang “${BOOK_STATUS_LABELS[target]}”. Ngày hoàn thành sẽ bị xóa và sách không còn được tính vào mục tiêu, thống kê sách đã hoàn thành.`}
      onConfirm={() => setBookStatus(id, target)}
    />
  );
}

export function DeleteBookButton({ id, title, counts }: { id: string; title: string; counts: RelatedContent["counts"] }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      trigger={(open) => <Button variant="secondary" onClick={open}><Trash2 aria-hidden className="size-4" />Xóa</Button>}
      title={`Xóa “${title}”?`} confirmLabel="Xóa sách" successMessage="Đã xóa sách"
      description={(
        <div className="space-y-2">
          <p><strong className="text-ink">Bị xóa vĩnh viễn:</strong> thông tin sách, ảnh bìa, file PDF và {counts.sessions} phiên đọc.</p>
          <p>
            <strong className="text-ink">Được giữ lại</strong> nhưng không còn gắn với sách: {counts.notes} ghi chú,{" "}
            {counts.highlights} trích dẫn.
          </p>
        </div>
      )}
      onConfirm={() => deleteBook(id)} onDone={() => router.replace("/library")}
    />
  );
}
