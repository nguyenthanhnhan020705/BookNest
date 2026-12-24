import Link from "next/link";
import { Badge, Card } from "@/components/ui/display";
import { ToggleButton } from "@/components/ui/toggle-button";
import { formatDate } from "@/lib/dates";
import { excerpt } from "@/lib/text";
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

export function HighlightCard({ highlight }: { highlight: Highlight }) {
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <blockquote className="min-w-0 border-l-4 border-clay pl-4 font-serif text-lg leading-relaxed [overflow-wrap:anywhere]">
          <Link className="hover:underline" href={`/highlights/${highlight.id}`}>
            <span className="line-clamp-6 whitespace-pre-wrap">{highlight.quote}</span>
          </Link>
        </blockquote>
        <FavoriteToggle highlight={highlight} />
      </div>
      <Attribution highlight={highlight} />
      {highlight.comment && (
        <p className="rounded-lg bg-sunken p-3 text-sm [overflow-wrap:anywhere]">
          <span className="font-medium">Suy nghĩ của tôi: </span>{excerpt(highlight.comment)}
        </p>
      )}
      <TagLinks tags={highlight.tags} />
    </Card>
  );
}
