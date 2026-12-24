import { Badge } from "@/components/ui/display";
import { BOOK_STATUS_LABELS, type BookStatus } from "@/lib/labels";

const TONES = { want_to_read: "neutral", reading: "clay", completed: "accent", paused: "neutral", dropped: "neutral" } as const;

export function StatusBadge({ status }: { status: BookStatus }) {
  return <Badge tone={TONES[status]}>{BOOK_STATUS_LABELS[status]}</Badge>;
}

export function Rating({ value }: { value: number | null }) {
  if (!value) return null;
  return (
    <span className="text-clay">
      <span aria-hidden>{"★".repeat(value)}{"☆".repeat(5 - value)}</span>
      <span className="sr-only">Đánh giá {value} trên 5</span>
    </span>
  );
}
