import { cn } from "@/components/ui/cn";

type CoverBook = { id: string; title: string; author: string | null; coverUpdatedAt: Date | null };

/** The uploaded cover, or a typographic one. Decorative: the title is always shown next to it. */
export function BookCover({ book, className }: { book: CoverBook; className?: string }) {
  const frame = cn("aspect-[2/3] w-full overflow-hidden rounded-md border border-line", className);
  if (book.coverUpdatedAt) {
    return (
      // The optimizer cannot send the session cookie; covers are already resized when uploaded.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`/api/covers/${book.id}?v=${book.coverUpdatedAt.getTime()}`} alt="" loading="lazy" decoding="async"
        className={cn(frame, "bg-sunken object-cover")}
      />
    );
  }
  return (
    <div aria-hidden className={cn(frame, "flex flex-col justify-between border-l-4 border-l-accent bg-accent-soft p-[8%] font-serif text-accent")}>
      <span className="line-clamp-4 text-sm font-semibold leading-snug [overflow-wrap:anywhere]">{book.title}</span>
      <span className="line-clamp-2 text-xs [overflow-wrap:anywhere]">{book.author}</span>
    </div>
  );
}
