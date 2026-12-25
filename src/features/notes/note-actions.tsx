"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { ToggleButton } from "@/components/ui/toggle-button";
import { deleteNoteAction, setFavoriteAction, setPinnedAction } from "./actions";

export function NoteToggles({ id, isFavorite, isPinned }: { id: string; isFavorite: boolean; isPinned: boolean }) {
  return (
    <div className="flex shrink-0">
      <ToggleButton kind="pin" active={isPinned} onToggle={(next) => setPinnedAction(id, next)} />
      <ToggleButton kind="favorite" active={isFavorite} onToggle={(next) => setFavoriteAction(id, next)} />
    </div>
  );
}

export function DeleteNoteButton({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      title="Xóa ghi chú?" confirmLabel="Xóa ghi chú" successMessage="Đã xóa ghi chú"
      description={`Ghi chú “${title}” sẽ bị xóa vĩnh viễn.`}
      onConfirm={() => deleteNoteAction(id)} onDone={() => router.replace("/vault")}
      trigger={(open) => <Button variant="secondary" onClick={open}><Trash2 aria-hidden className="size-4" />Xóa</Button>}
    />
  );
}
