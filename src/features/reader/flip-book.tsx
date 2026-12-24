"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type Ref } from "react";
import { cn } from "@/components/ui/cn";
import styles from "./flip-book.module.css";
import { FlipEngine } from "./flip-engine";
import { fitPage } from "./paging";

export type FlipBookHandle = { flip(direction: 1 | -1): void; goTo(page: number): void };

/** Space around the book for its shadow. */
const MARGIN = 48;
const SWIPE = 40;
const WHEEL_STEP = 80;

/** `initialPage` and the callbacks must be stable: a change starts the book over. */
export function FlipBook({ pdf, pageCount, aspect, initialPage, single, zoom, onPageChange, onError, ref }: {
  pdf: PDFDocumentProxy; pageCount: number; /** Width / height of a page. */ aspect: number;
  initialPage: number; single: boolean; zoom: number;
  onPageChange: (page: number) => void; onError: (error: Error) => void; ref: Ref<FlipBookHandle>;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const book = useRef<HTMLDivElement>(null);
  const left = useRef<HTMLDivElement>(null);
  const right = useRef<HTMLDivElement>(null);
  const engine = useRef<FlipEngine>(null);
  const pressed = useRef<{ x: number; y: number } | null>(null);
  const [area, setArea] = useState<{ width: number; height: number } | null>(null);
  const size = useMemo(() => (area ? fitPage(area, aspect, single, zoom) : null), [area, aspect, single, zoom]);

  useImperativeHandle(ref, () => ({
    flip: (direction) => engine.current?.flip(direction),
    goTo: (page) => engine.current?.goTo(page),
  }), []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let first = true;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      const update = () => setArea({ width: Math.max(120, width - MARGIN), height: Math.max(120, height - MARGIN) });
      clearTimeout(timer);
      // Every size redraws the pages, so wait until the window stops changing.
      if (first) update();
      else timer = setTimeout(update, 150);
      first = false;
    });
    observer.observe(frame.current!);
    return () => { clearTimeout(timer); observer.disconnect(); };
  }, []);

  useEffect(() => {
    const current = new FlipEngine(
      pdf, pageCount, initialPage, { book: book.current!, left: left.current!, right: right.current! }, { onPageChange, onError },
    );
    engine.current = current;
    return () => { current.destroy(); engine.current = null; };
  }, [pdf, pageCount, initialPage, onPageChange, onError]);

  useEffect(() => {
    if (size) engine.current?.setLayout({ ...size, single });
  }, [size, single, pdf, pageCount, initialPage, onPageChange, onError]);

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

  function release(event: PointerEvent) {
    const start = pressed.current;
    pressed.current = null;
    if (!start) return;
    const [dx, dy] = [event.clientX - start.x, event.clientY - start.y];
    if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy)) return engine.current?.flip(dx < 0 ? 1 : -1);
    if (Math.hypot(dx, dy) > 10) return;
    const box = book.current!.getBoundingClientRect();
    engine.current?.flip(event.clientX < box.left + box.width / 2 ? -1 : 1);
  }

  return (
    <div ref={frame} className="relative min-h-0 flex-1">
      <div ref={scroller} className={cn("absolute inset-0 flex p-6", zoom > 1 ? "overflow-auto" : "touch-pan-y overflow-hidden")}>
        <div
          ref={book} className={cn(styles.book, single && styles.single, zoom <= 1 && styles.shift)}
          style={{ "--pw": `${size?.width ?? 0}px`, "--ph": `${size?.height ?? 0}px` } as CSSProperties}
          onPointerDown={(event) => { pressed.current = event.isPrimary && event.button === 0 ? { x: event.clientX, y: event.clientY } : null; }}
          onPointerUp={release} onPointerCancel={() => { pressed.current = null; }}
        >
          <div ref={left} className={cn(styles.slot, styles.left)} />
          <div ref={right} className={cn(styles.slot, styles.right)} />
        </div>
      </div>
    </div>
  );
}
