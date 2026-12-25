"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { deleteHighlight } from "./actions";

export function DeleteHighlightButton({ id, bookId }: { id: string; bookId: string | null }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      title="Xóa trích dẫn?" successMessage="Đã xóa trích dẫn"
      description="Trích dẫn và phần suy nghĩ của bạn sẽ bị xóa vĩnh viễn. Sách và thẻ liên quan được giữ nguyên."
      onConfirm={() => deleteHighlight(id)} onDone={() => router.replace(bookId ? `/library/${bookId}` : "/library")}
      trigger={(open) => <Button variant="secondary" onClick={open}><Trash2 aria-hidden className="size-4" />Xóa</Button>}
    />
  );
}
