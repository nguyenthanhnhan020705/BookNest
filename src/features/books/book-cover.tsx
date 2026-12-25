import { cn } from "@/components/ui/cn";

type CoverBook = { id: string; title: string; author: string | null; coverUpdatedAt: Date | null };

/** Cloth colours for books without a picture; the light lettering is readable on each. */
const CLOTHS = ["#2f5545", "#7d4426", "#2f4763", "#5e3a56", "#6b5320", "#7a3038"];

/** The same book always gets the same colour. */
const clothOf = (title: string) => CLOTHS[[...title].reduce((sum, char) => (sum * 31 + char.codePointAt(0)!) % 9973, 0) % CLOTHS.length];

/**
 * The cover of the book, or a cloth-bound one. Decorative: the title is always shown next to it.
 * Inside an element with the class `book-open` it swings open on hover.
 */
export function BookCover({ book, className, compact }: {
  book: CoverBook; className?: string; /** Too small for lettering: a plain cloth cover. */ compact?: boolean;
}) {
  return (
    <div aria-hidden className={cn("book", className)}>
    <span className="book-pages" />
    <div
      className="book-board @container relative aspect-[2/3] w-full overflow-hidden rounded-l-xs rounded-r-md bg-sunken shadow-[0_1px_2px_rgb(0_0_0/0.25),0_8px_20px_-6px_rgb(0_0_0/0.35)]"
    >
      {book.coverUpdatedAt ? (
        // The optimizer cannot send the session cookie; covers are already resized when uploaded.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/covers/${book.id}?v=${book.coverUpdatedAt.getTime()}`} alt="" loading="lazy" decoding="async"
          className="size-full object-cover object-top"
        />
      ) : compact ? (
        <div className="size-full" style={{ background: clothOf(book.title) }} />
      ) : (
        <div className="flex size-full flex-col justify-between p-[12%] pl-[16%] text-center font-serif text-[#fbf4e4]" style={{ background: clothOf(book.title) }}>
          {/* The padding is outside the clamped text: a clamped line would show in it. */}
          <span className="border-y border-current/40 py-[8%]">
            <span className="line-clamp-3 text-xs font-semibold leading-snug [overflow-wrap:anywhere] @[9rem]:line-clamp-5 @[9rem]:text-base @[9rem]:leading-snug">{book.title}</span>
          </span>
          <span className="line-clamp-2 text-xs [overflow-wrap:anywhere]">{book.author}</span>
        </div>
      )}
      {/* The fold beside the spine, and the light on the edge of the board. */}
      <span className="absolute inset-0 rounded-[inherit] bg-[linear-gradient(to_right,rgb(0_0_0/0.22),rgb(255_255_255/0.22)_2%,rgb(0_0_0/0.14)_5%,transparent_9%)] ring-1 ring-inset ring-black/10" />
    </div>
    </div>
  );
}
