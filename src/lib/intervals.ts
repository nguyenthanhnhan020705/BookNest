export type PageRange = { startPage: number; endPage: number };

/** Merges overlapping or adjacent inclusive ranges, sorted by start. */
export function mergeRanges(ranges: PageRange[]): PageRange[] {
  const merged: PageRange[] = [];
  for (const range of [...ranges].sort((a, b) => a.startPage - b.startPage)) {
    const last = merged.at(-1);
    if (last && range.startPage <= last.endPage + 1) last.endPage = Math.max(last.endPage, range.endPage);
    else merged.push({ startPage: range.startPage, endPage: range.endPage });
  }
  return merged;
}

/** Number of distinct pages covered by the ranges. */
export function countUnionPages(ranges: PageRange[]): number {
  return mergeRanges(ranges).reduce((sum, r) => sum + r.endPage - r.startPage + 1, 0);
}

/**
 * Pages read for the first time on each date, per book. Rereading adds nothing,
 * so the values always sum to the distinct page total.
 */
export function newPagesByDate(sessions: (PageRange & { bookId: string; readOn: string })[]): Map<string, number> {
  const result = new Map<string, number>();
  const seen = new Map<string, PageRange[]>();
  for (const s of [...sessions].sort((a, b) => a.readOn.localeCompare(b.readOn))) {
    const before = seen.get(s.bookId) ?? [];
    const after = mergeRanges([...before, s]);
    const added = countUnionPages(after) - countUnionPages(before);
    seen.set(s.bookId, after);
    result.set(s.readOn, (result.get(s.readOn) ?? 0) + added);
  }
  return result;
}

/** 0-100, or null when the page count is unknown. A completed book always shows 100. */
export function bookProgress(book: { status: string; pagesRead: number; totalPages: number | null }): number | null {
  if (book.status === "completed") return 100;
  if (!book.totalPages) return null;
  return Math.min(100, Math.floor((book.pagesRead / book.totalPages) * 100));
}
