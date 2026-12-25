import type { PDFDocumentProxy } from "pdfjs-dist";
import styles from "./flip-book.module.css";
import { clampPage, firstPage, lastSpread, pagesOf, spreadIndex } from "./paging";
import { renderPage, renderText, type PageDrawing } from "./pdf";

const TURN_MS = 620;
/** How long a turn waits for pages that are still being drawn before it shows blank paper. */
const PATIENCE_MS = 250;
const MAX_PIXELS = 8_000_000;
const CACHE_PIXELS = 48_000_000;

export type Layout = { width: number; height: number; single: boolean };
type Elements = { book: HTMLElement; left: HTMLElement; right: HTMLElement };

function div(className: string | undefined): HTMLDivElement {
  const element = document.createElement("div");
  element.className = className ?? "";
  return element;
}

/** Changes a page on screen. Text marked on the old page must not carry over to the new one. */
function replacePage(slot: HTMLElement, ...content: HTMLElement[]) {
  const selection = window.getSelection();
  if (selection && (slot.contains(selection.anchorNode) || slot.contains(selection.focusNode))) selection.removeAllRanges();
  slot.replaceChildren(...content);
}

/** Draws the two visible pages and animates sheets of paper between them. */
export class FlipEngine {
  private index = 0;
  private layout: Layout | null = null;
  private readonly cache = new Map<number, { key: string; drawing: PageDrawing }>();
  private leaf: HTMLElement | null = null;
  private turning = false;
  /** Changes whenever running work becomes outdated: a jump, a new size or the end of the engine. */
  private generation = 0;

  constructor(
    private readonly pdf: PDFDocumentProxy, private readonly pageCount: number, private page: number,
    private readonly elements: Elements, private readonly onPageChange: (page: number) => void,
  ) {}

  /** Undefined until the first layout. */
  get single() {
    return this.layout?.single;
  }

  setLayout(layout: Layout) {
    // Drawings of another size are useless now, and expensive to finish.
    if (this.layout?.width !== layout.width || this.layout.height !== layout.height) this.clear();
    this.layout = layout;
    this.index = spreadIndex(this.page, layout.single);
    this.settle();
  }

  goTo(target: number) {
    if (!this.layout) return;
    const next = spreadIndex(clampPage(target, this.pageCount), this.layout.single);
    if (next === this.index) return;
    if (Math.abs(next - this.index) === 1 && !this.turning) return this.flip(next > this.index ? 1 : -1);
    this.moveTo(next);
    this.settle();
  }

  /** Ignored while a sheet is already turning. */
  flip(direction: 1 | -1) {
    if (!this.layout || this.turning) return;
    const next = this.index + direction;
    if (next < 0 || next > lastSpread(this.pageCount, this.layout.single)) return;
    const from = this.pages();
    this.moveTo(next);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return this.settle();
    void this.turn(direction, from, this.layout);
  }

  destroy() {
    this.stop();
    this.layout = null;
    this.clear();
  }

  private clear() {
    for (const { drawing } of this.cache.values()) drawing.cancel();
    this.cache.clear();
  }

  private pages() {
    return pagesOf(this.index, this.pageCount, this.layout!.single);
  }

  private moveTo(index: number) {
    this.index = index;
    this.page = firstPage(this.pages());
    this.onPageChange(this.page);
  }

  private stop() {
    this.generation++;
    this.leaf?.remove();
    this.leaf = null;
    this.turning = false;
    delete this.elements.book.dataset.turning;
  }

  /** Shows the current pages at once, dropping any turn in progress. */
  private settle() {
    this.stop();
    const { left, right } = this.pages();
    this.show(this.elements.left, left);
    this.show(this.elements.right, right);
    this.alignCover();
    this.preload();
  }

  /** A lone first or last page moves to the middle of the screen. */
  private alignCover() {
    const { left, right } = this.pages();
    const lone = this.layout!.single || (left && right) ? "" : right ? "right" : "left";
    this.elements.book.dataset.lone = lone;
  }

  private async turn(direction: 1 | -1, from: ReturnType<typeof pagesOf>, { single }: Layout) {
    this.turning = true;
    this.elements.book.dataset.turning = "";
    const generation = this.generation;
    const to = this.pages();
    const forward = direction > 0;
    const { left, right } = this.elements;
    // A single page always turns around its left edge, and its back is blank paper.
    const front = single ? (forward ? from.right : to.right) : forward ? from.right : from.left;
    const back = single ? null : forward ? to.left : to.right;
    const [frontSheet, backSheet] = await Promise.all([this.sheet(front), this.sheet(back)]);
    if (generation !== this.generation) return;

    const leaf = div(`${styles.leaf} ${single || forward ? styles.fromRight : styles.fromLeft}`);
    if (single) leaf.style.left = "0";
    const shades = [frontSheet, backSheet].map((sheet, side) => {
      const face = div(`${styles.face} ${side === 0 ? styles.front : styles.back}`);
      const shade = div(styles.shade);
      face.append(...(sheet ? [sheet] : []), shade);
      leaf.append(face);
      return shade;
    });
    this.leaf = leaf;
    this.elements.book.append(leaf);
    if (single) {
      if (forward) this.show(right, to.right);
    } else if (forward) this.show(right, to.right);
    else this.show(left, to.left);
    this.alignCover();

    const [start, end] = single ? (forward ? [0, -180] : [-180, 0]) : [0, forward ? -180 : 180];
    for (const shade of shades) {
      shade.animate([{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], { duration: TURN_MS, easing: "ease-in-out" });
    }
    const animation = leaf.animate(
      [{ transform: `rotateY(${start}deg)` }, { transform: `rotateY(${end}deg)` }],
      { duration: TURN_MS, easing: "cubic-bezier(.42,.02,.3,1)", fill: "forwards" },
    );
    await animation.finished.catch(() => undefined);
    if (generation !== this.generation) return;
    // Let the page under the sheet be painted first, so that removing the sheet does not flash.
    if (single || !forward) this.show(right, to.right);
    if (!single && forward) this.show(left, to.left);
    await Promise.race([Promise.allSettled([to.left, to.right].map((page) => page && this.bitmap(page))), this.wait(PATIENCE_MS)]);
    if (generation !== this.generation) return;
    this.stop();
    this.preload();
  }

  private wait(ms: number) {
    return new Promise<null>((resolve) => { setTimeout(() => resolve(null), ms); });
  }

  /** A drawn copy of a page for a turning sheet, or null (blank paper) when it is not ready in time. */
  private async sheet(page: number | null): Promise<HTMLCanvasElement | null> {
    if (page === null) return null;
    const bitmap = await Promise.race([this.bitmap(page).catch(() => null), this.wait(PATIENCE_MS)]);
    return bitmap && this.paper(bitmap);
  }

  private show(slot: HTMLElement, page: number | null) {
    const wanted = String(page ?? "");
    // While the same page is redrawn at a new size, the old drawing stays visible.
    if (slot.dataset.page !== wanted) replacePage(slot);
    slot.dataset.page = wanted;
    slot.classList.toggle(styles.empty!, page === null);
    if (page === null) return;
    const { layout } = this;
    this.bitmap(page).then((bitmap) => {
      if (slot.dataset.page !== wanted || this.layout !== layout) return;
      const canvas = this.paper(bitmap);
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", `Trang ${page}`);
      replacePage(slot, canvas, div(styles.spine));
      void this.addText(slot, page);
    }).catch(() => {
      // Only this page is damaged: the rest of the book can still be read.
      if (slot.dataset.page !== wanted || this.layout !== layout) return;
      const notice = div(styles.notice);
      notice.textContent = `Không hiển thị được trang ${page}`;
      replacePage(slot, notice);
    });
  }

  /** Without it the page can still be read, only not selected. */
  private async addText(slot: HTMLElement, page: number) {
    const layout = this.layout!;
    const text = await renderText(this.pdf, page, layout.width, layout.height).catch(() => null);
    if (!text || slot.dataset.page !== String(page) || this.layout !== layout) return;
    // The page may have been shown twice meanwhile.
    if (slot.querySelector("[data-text-page]")) return;
    text.classList.add(styles.text!);
    text.append(div(styles.rest));
    slot.append(text);
  }

  /** The size of the drawing: sharp on dense screens, within what a browser can keep in memory. */
  private pixels() {
    const { width, height } = this.layout!;
    const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (width * height)));
    return { width: Math.round(width * scale), height: Math.round(height * scale) };
  }

  private paper(bitmap: HTMLCanvasElement): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    Object.assign(canvas, this.pixels());
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#fdfbf6";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, Math.round((canvas.width - bitmap.width) / 2), Math.round((canvas.height - bitmap.height) / 2));
    return canvas;
  }

  private bitmap(page: number): Promise<HTMLCanvasElement> {
    const { width, height } = this.pixels();
    const key = `${width}x${height}`;
    const cached = this.cache.get(page);
    this.cache.delete(page);
    if (cached?.key === key) {
      this.cache.set(page, cached);
      return cached.drawing.canvas;
    }
    const drawing = renderPage(this.pdf, page, width, height);
    this.cache.set(page, { key, drawing });
    drawing.canvas.catch(() => { if (this.cache.get(page)?.drawing === drawing) this.cache.delete(page); });
    const limit = Math.max(6, Math.min(16, Math.floor(CACHE_PIXELS / (width * height))));
    for (const [oldest, { drawing: unused }] of this.cache) {
      if (this.cache.size <= limit) break;
      unused.cancel();
      this.cache.delete(oldest);
    }
    return drawing.canvas;
  }

  private preload() {
    const { single } = this.layout!;
    for (const index of [this.index + 1, this.index - 1]) {
      if (index < 0 || index > lastSpread(this.pageCount, single)) continue;
      const { left, right } = pagesOf(index, this.pageCount, single);
      // A failure is reported when the page is actually shown.
      for (const page of [left, right]) if (page) this.bitmap(page).catch(() => undefined);
    }
  }
}
