"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Select } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { BOOK_STATUS_LABELS, toOptions, type BookStatus } from "@/lib/labels";
import { deleteBook, setBookStatus } from "./actions";
import type { RelatedContent } from "./service";

export function StatusSelect({ id, status }: { id: string; status: BookStatus }) {
  const [shown, setShown] = useOptimistic(status);
  const [pending, startTransition] = useTransition();
  const toast = useToast();
  return (
    <Select
      aria-label="Trạng thái đọc" value={shown} disabled={pending} options={toOptions(BOOK_STATUS_LABELS)}
      onChange={(event) => {
        const next = event.target.value as BookStatus;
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
      }}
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
          <p><strong className="text-ink">Bị xóa vĩnh viễn:</strong> thông tin sách, ảnh bìa và {counts.sessions} phiên đọc.</p>
          <p>
            <strong className="text-ink">Được giữ lại</strong> nhưng không còn gắn với sách: {counts.journals} nhật ký,{" "}
            {counts.notes} ghi chú, {counts.highlights} trích dẫn.
          </p>
        </div>
      )}
      onConfirm={() => deleteBook(id)} onDone={() => router.replace("/library")}
    />
  );
}
