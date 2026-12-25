import Link from "next/link";
import { Badge, Card } from "@/components/ui/display";
import { formatDateTime } from "@/lib/dates";
import { NOTE_TYPE_LABELS, SOURCE_TYPE_LABELS } from "@/lib/labels";
import { NoteToggles } from "./note-actions";
import type { NoteListItem } from "./service";

export function NoteCard({ note, timezone }: { note: NoteListItem; timezone: string }) {
  return (
    <Card className="lift relative flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <h2 className="min-w-0 pt-1 text-lg font-semibold leading-snug [overflow-wrap:anywhere]">
          <Link href={`/vault/${note.id}`} className="transition-colors after:absolute after:inset-0 after:rounded-xl hover:text-accent">{note.title}</Link>
        </h2>
        {/* Above the link that covers the card. */}
        <div className="relative z-10 shrink-0"><NoteToggles id={note.id} isFavorite={note.isFavorite} isPinned={note.isPinned} /></div>
      </div>
      <p className="line-clamp-4 flex-1 text-sm text-muted [overflow-wrap:anywhere]">{note.excerpt}</p>
      <div className="flex flex-wrap gap-1.5">
        <Badge tone="accent">{NOTE_TYPE_LABELS[note.type]}</Badge>
        {note.importance === 3 && <Badge tone="clay">Quan trọng</Badge>}
      </div>
      <p className="text-xs text-muted [overflow-wrap:anywhere]">
        {note.bookTitle ?? note.sourceTitle ?? SOURCE_TYPE_LABELS[note.sourceType]}, sửa {formatDateTime(note.updatedAt, timezone)}
      </p>
    </Card>
  );
}
