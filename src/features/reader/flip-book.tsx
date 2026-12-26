"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";
import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type Ref } from "react";
import { cn } from "@/components/ui/cn";
import styles from "./flip-book.module.css";
import { FlipEngine } from "./flip-engine";
import { fitPage } from "./paging";
import { markedPassage, type Passage } from "./passage";

export type FlipBookHandle = { flip(direction: 1 | -1): void; goTo(page: number): void };

/** Space around the book for its shadow, less on a screen that has no height to spare. */
const MARGIN = 48;
const [SHORT_AREA, SHORT_MARGIN] = [300, 16];
const SWIPE = 40;
const WHEEL_STEP = 80;
/** A mouse may move this far during a click. */
const JITTER = 3;
/** Without a mouse button to release, marking text is over when it stops changing. */
const MARK_MS = 500;
/** Redrawing pages is slow, so it waits until the size stops changing. Until then the browser scales them. */
const REDRAW_MS = 150;

/** `initialPage`, `onPageChange` and `onMark` must be stable: a change starts the book over. */
export function FlipBook({ pdf, pageCount, aspect, initialPage, single, zoom, onPageChange, onMark, ref }: {
  pdf: PDFDocumentProxy; pageCount: number; /** Width / height of a page. */ aspect: number;
  initialPage: number; single: boolean; zoom: number;
  onPageChange: (page: number) => void; /** Text was marked on a page. */ onMark: (passage: Passage) => void; ref: Ref<FlipBookHandle>;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const book = useRef<HTMLDivElement>(null);
  const left = useRef<HTMLDivElement>(null);
  const right = useRef<HTMLDivElement>(null);
  const engine = useRef<FlipEngine>(null);
  const pressed = useRef<{ x: number; y: number; onText: boolean; marked: boolean } | null>(null);
  /** The point of the book in the middle of the screen, as fractions of its size. */
  const center = useRef({ x: 0.5, y: 0.5 });
  const [area, setArea] = useState<{ width: number; height: number } | null>(null);
  const size = useMemo(() => (area ? fitPage(area, aspect, single, zoom) : null), [area, aspect, single, zoom]);

  useImperativeHandle(ref, () => ({
    flip: (direction) => engine.current?.flip(direction),
    goTo: (page) => engine.current?.goTo(page),
  }), []);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      const margin = height < SHORT_AREA ? SHORT_MARGIN : MARGIN;
      setArea({ width: Math.max(120, width - margin), height: Math.max(120, height - margin) });
    });
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const element = scroller.current!;
    const { x, y } = center.current;
    element.scrollLeft = x * element.scrollWidth - element.clientWidth / 2;
    element.scrollTop = y * element.scrollHeight - element.clientHeight / 2;
  }, [size]);

  useEffect(() => {
    const current = new FlipEngine(
      pdf, pageCount, initialPage, { book: book.current!, left: left.current!, right: right.current! }, onPageChange,
    );
    engine.current = current;
    return () => { current.destroy(); engine.current = null; };
  }, [pdf, pageCount, initialPage, onPageChange]);

  useEffect(() => {
    if (!size) return;
    const apply = () => engine.current?.setLayout({ ...size, single });
    if (engine.current?.single !== single) return apply();
    const timer = setTimeout(apply, REDRAW_MS);
    return () => clearTimeout(timer);
  }, [size, single, pdf, pageCount, initialPage, onPageChange]);

  useEffect(() => {
    const element = scroller.current!;
    let total = 0;
    let last = 0;
    function onWheel(event: WheelEvent) {
      // Ctrl + wheel is the browser's zoom; a zoomed book scrolls normally.
      if (event.ctrlKey || zoom > 1) return;
      event.preventDefault();
      if (event.timeStamp - last > 400) total = 0;
      last = event.timeStamp;
      total += event.deltaY + event.deltaX;
      if (Math.abs(total) < WHEEL_STEP) return;
      engine.current?.flip(total > 0 ? 1 : -1);
      total = 0;
    }
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [zoom]);

  useEffect(() => {
    const element = book.current!;
    let dragging = false;
    let changed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    function report() {
      if (dragging || !changed) return;
      changed = false;
      const passage = markedPassage(element);
      if (passage) onMark(passage);
    }
    function onChange() {
      changed = true;
      clearTimeout(timer);
      timer = setTimeout(report, MARK_MS);
    }
    const onDown = (event: globalThis.PointerEvent) => { dragging = event.pointerType === "mouse"; };
    function onUp() {
      delete element.dataset.marking;
      if (!dragging) return;
      dragging = false;
      report();
    }
    document.addEventListener("selectionchange", onChange);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onUp);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("selectionchange", onChange);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointercancel", onUp);
    };
  }, [onMark]);

  function rememberCenter() {
    const { scrollLeft, scrollTop, clientWidth, clientHeight, scrollWidth, scrollHeight } = scroller.current!;
    center.current = { x: (scrollLeft + clientWidth / 2) / scrollWidth, y: (scrollTop + clientHeight / 2) / scrollHeight };
  }

  function press(event: PointerEvent) {
    pressed.current = event.isPrimary && event.button === 0 ? {
      x: event.clientX, y: event.clientY,
      onText: (event.target as HTMLElement).closest("[data-text-page]") !== null, marked: markedPassage(book.current!) !== null,
    } : null;
  }

  function release(event: PointerEvent) {
    const start = pressed.current;
    pressed.current = null;
    if (!start) return;
    const [dx, dy] = [event.clientX - start.x, event.clientY - start.y];
    const mouse = event.pointerType === "mouse";
    // Marking text, or clicking to drop the marks, does not turn the page.
    if (start.marked || (markedPassage(book.current!) && (!mouse || Math.hypot(dx, dy) > JITTER))) return;
    if (mouse && start.onText && Math.hypot(dx, dy) > 10) return;
    if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy)) return engine.current?.flip(dx < 0 ? 1 : -1);
    if (Math.hypot(dx, dy) > 10) return;
    const box = book.current!.getBoundingClientRect();
    engine.current?.flip(event.clientX < box.left + box.width / 2 ? -1 : 1);
  }

  return (
    <div ref={frame} className="relative min-h-0 flex-1">
      <div ref={scroller} onScroll={rememberCenter} className={cn("absolute inset-0 flex p-6 short:p-2", zoom > 1 ? "overflow-auto" : "touch-pan-y overflow-hidden")}>
        <div
          ref={book} className={cn(styles.book, single && styles.single, zoom > 1 ? styles.collapse : styles.shift)}
          style={{ "--pw": `${size?.width ?? 0}px`, "--ph": `${size?.height ?? 0}px` } as CSSProperties}
          onPointerDown={press} onMouseDown={() => { book.current!.dataset.marking = ""; }}
          onPointerUp={release} onPointerCancel={() => { pressed.current = null; }}
        >
          <div ref={left} className={cn(styles.slot, styles.left)} />
          <div ref={right} className={cn(styles.slot, styles.right)} />
        </div>
      </div>
    </div>
  );
}
