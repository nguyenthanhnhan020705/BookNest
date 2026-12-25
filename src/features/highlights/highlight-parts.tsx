import Link from "next/link";
import { Badge } from "@/components/ui/display";
import { ToggleButton } from "@/components/ui/toggle-button";
import { formatDate } from "@/lib/dates";
import { setHighlightFavorite } from "./actions";
import type { Highlight } from "./service";

export function FavoriteToggle({ highlight }: { highlight: Pick<Highlight, "id" | "isFavorite"> }) {
  return <ToggleButton kind="favorite" active={highlight.isFavorite} onToggle={setHighlightFavorite.bind(null, highlight.id)} />;
}

export function Attribution({ highlight }: { highlight: Highlight }) {
  const author = highlight.source ?? highlight.bookAuthor;
  return (
    <p className="text-sm text-muted [overflow-wrap:anywhere]">
      {highlight.bookId && (
        <Link className="font-medium text-accent hover:underline" href={`/library/${highlight.bookId}`}>{highlight.bookTitle}</Link>
      )}
      {[author, highlight.page && `trang ${highlight.page}`, `lưu ngày ${formatDate(highlight.savedOn)}`]
        .filter(Boolean)
        .map((part, index) => <span key={index}>{(index > 0 || highlight.bookId) && " · "}{part}</span>)}
    </p>
  );
}

export function TagLinks({ tags }: { tags: Highlight["tags"] }) {
  if (tags.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {tags.map((tag) => (
        <li key={tag.id} className="max-w-full"><Link href={`/topics/tags/${tag.id}`}><Badge>#{tag.name}</Badge></Link></li>
      ))}
    </ul>
  );
}
