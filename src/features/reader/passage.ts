export type Passage = { text: string; /** The PDF page the passage starts on. */ page: number };

/** Turns the lines of a printed page back into running text. */
export function joinLines(text: string): string {
  return text
    .normalize("NFC")
    // Invisible characters that PDF files leave between words and lines.
    .replace(/[\u0000-\u0008\u000e-\u001f\u200b\ufeff]/g, "")
    .replace(/\u00ad\s*/g, "")
    // A word split at the end of a line.
    .replace(/(\p{Ll})-[^\S\n]*\n\s*(?=\p{Ll})/gu, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/** A PDF page beyond the end of the printed book cannot be its page number. */
export const quotePage = (page: number, totalPages: number | null) =>
  totalPages !== null && page > totalPages ? "" : String(page);

/** The text marked on the pages inside `book`, or null. Lines of a page are separated by `<br>`. */
export function markedPassage(book: HTMLElement): Passage | null {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !book.contains(selection.anchorNode)) return null;
  const range = selection.getRangeAt(0);
  const parts: Passage[] = [];
  for (const layer of book.querySelectorAll<HTMLElement>("[data-text-page]")) {
    if (!range.intersectsNode(layer)) continue;
    const part = document.createRange();
    part.selectNodeContents(layer);
    if (range.compareBoundaryPoints(Range.START_TO_START, part) > 0) part.setStart(range.startContainer, range.startOffset);
    if (range.compareBoundaryPoints(Range.END_TO_END, part) < 0) part.setEnd(range.endContainer, range.endOffset);
    const content = part.cloneContents();
    for (const lineEnd of content.querySelectorAll("br")) lineEnd.replaceWith("\n");
    const text = content.textContent ?? "";
    if (text.trim()) parts.push({ text, page: Number(layer.dataset.textPage) });
  }
  const text = joinLines(parts.map((part) => part.text).join("\n"));
  return text ? { text, page: parts[0]!.page } : null;
}
