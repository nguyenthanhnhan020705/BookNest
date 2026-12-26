"use client";

import { ArrowLeft, ChevronLeft, ChevronRight, LoaderCircle, Minus, Plus, Quote } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { startReading } from "@/features/books/actions";
import { FlipBook, type FlipBookHandle } from "./flip-book";
import { firstPage, lastSpread, pagesOf, spreadIndex } from "./paging";
import type { BookStatus } from "@/lib/labels";
import type { Passage } from "./passage";
import { openStoredPdf } from "./pdf";
import { QuotePanel, type QuotePanelHandle, type SavedQuote } from "./quote-panel";
import { ReadingTimer } from "./reading-timer";
import type { BookFile } from "./service";
import type { MinutesGoal } from "./timer";
import { useLastPage } from "./use-last-page";
import { useNarrowScreen, useSinglePage } from "./use-preferences";

const [MIN_ZOOM, MAX_ZOOM, ZOOM_STEP] = [50, 300, 10];

/** Only used when page 1 is damaged: the proportions of A4. */
const A4 = { width: 210, height: 297 };

type Opened = { pdf: PDFDocumentProxy; aspect: number };

export function Reader({ userId, book, file, timezone, minutesGoal, quotes }: {
  userId: string; book: { id: string; title: string; totalPages: number | null; status: BookStatus }; file: BookFile;
  timezone: string; /** Today's goal in minutes, if there is one. */ minutesGoal: MinutesGoal | null;
  /** Saved from this book, newest first. */ quotes: SavedQuote[];
}) {
  const router = useRouter();
  const [opened, setOpened] = useState<Opened | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  /** Where the book opens: the saved page, or the page being read when it is opened again after an error. */
  const [startPage, setStartPage] = useState(file.lastPage);
  const [page, setPage] = useState(file.lastPage);
  const [zoom, setZoom] = useState(100);
  /** The form that saves the reading time is open. */
  const [finishing, setFinishing] = useState(false);
  const [quoting, setQuoting] = useState(false);
  const [singleChosen, setSingleChosen] = useSinglePage();
  const narrow = useNarrowScreen();
  const single = singleChosen || narrow;
  const flipBook = useRef<FlipBookHandle>(null);
  const quotePanel = useRef<QuotePanelHandle>(null);
  const savePage = useLastPage(file.id);

  const onPageChange = useCallback((next: number) => { setPage(next); savePage(next); }, [savePage]);
  const onMark = useCallback((passage: Passage) => { quotePanel.current?.fill(passage); setQuoting(true); }, []);

  useEffect(() => {
    let closed = false;
    let pdf: PDFDocumentProxy | undefined;
    const close = () => { void pdf?.loadingTask.destroy(); };
    (async () => {
      try {
        pdf = await openStoredPdf(file, () => { if (!closed) setFailed(true); });
        if (closed) return close();
        const { width, height } = await pdf.getPage(1).then((first) => first.getViewport({ scale: 1 }), () => A4);
        if (!closed) setOpened({ pdf, aspect: width / height });
      } catch {
        if (!closed) setFailed(true);
      }
    })();
    return () => { closed = true; close(); };
    // Saving the page refreshes `file`; only another file needs to be opened again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.id, attempt]);

  // Only once the book can be seen: a file that does not open is not being read.
  const starting = book.status === "want_to_read" && opened !== null;
  useEffect(() => {
    // Reading goes on when this fails; saving the session sets the status too.
    if (starting) void startReading(book.id).catch(() => {});
  }, [starting, book.id]);

  function retry() {
    // The file may have been replaced or deleted, or the session may be over.
    router.refresh();
    setStartPage(page);
    setOpened(null);
    setFailed(false);
    setAttempt((n) => n + 1);
  }

  const changeZoom = (step: number) => setZoom((value) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, value + step)));

  useEffect(() => {
    // Typing in the form must not turn pages.
    if (finishing) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement;
      if (target.closest("input, textarea")) return;
      // Space presses a focused button or link.
      if (event.key === " " && target.closest("button, a")) return;
      const action = {
        ArrowRight: () => flipBook.current?.flip(1), PageDown: () => flipBook.current?.flip(1), " ": () => flipBook.current?.flip(1),
        ArrowLeft: () => flipBook.current?.flip(-1), PageUp: () => flipBook.current?.flip(-1),
        Home: () => flipBook.current?.goTo(1), End: () => flipBook.current?.goTo(file.pageCount),
        "+": () => changeZoom(ZOOM_STEP), "=": () => changeZoom(ZOOM_STEP), "-": () => changeZoom(-ZOOM_STEP),
        d: () => { if (!narrow) setSingleChosen(!singleChosen); },
      }[event.key.length === 1 ? event.key.toLowerCase() : event.key];
      if (!action) return;
      event.preventDefault();
      action();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [file.pageCount, finishing, narrow, singleChosen, setSingleChosen]);

  const spread = spreadIndex(page, single);
  const shown = pagesOf(spread, file.pageCount, single);
  const shownPage = firstPage(shown);
  const ready = opened !== null && !failed;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-sunken">
      <header className="flex flex-wrap items-center gap-2 border-b border-line bg-surface px-2 py-2 short:py-0.5 sm:px-4">
        <ButtonLink href={`/library/${book.id}`} variant="ghost" size="icon" aria-label="Về trang sách"><ArrowLeft aria-hidden className="size-5" /></ButtonLink>
        <h1 className="min-w-0 flex-1 truncate text-lg font-semibold">{book.title}</h1>
        <ReadingTimer
          fileId={file.id} book={book} timezone={timezone} goal={minutesGoal} firstPage={shownPage} lastPage={shown.right ?? shownPage}
          ready={ready} finishing={finishing} onFinishing={setFinishing}
        />
        <Button variant={quoting ? "secondary" : "ghost"} size="icon" className="sm:w-auto sm:px-3" aria-label="Trích dẫn" aria-expanded={quoting} aria-controls="quote-panel" onClick={() => setQuoting(!quoting)}>
          <Quote aria-hidden className="size-4" /><span className="hidden text-sm sm:inline">Trích dẫn</span>
        </Button>
        {!narrow && (
          <div role="group" aria-label="Số trang hiển thị" className="flex gap-1 rounded-lg bg-sunken p-1">
            {[true, false].map((value) => (
              <button
                key={String(value)} type="button" aria-pressed={singleChosen === value} onClick={() => setSingleChosen(value)}
                className={cn("min-h-8 rounded-md px-3 text-sm", singleChosen === value ? "bg-surface font-semibold text-accent shadow-sm" : "text-muted hover:text-ink")}
              >
                {value ? "1 trang" : "2 trang"}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center">
          <Button variant="ghost" size="icon" aria-label="Thu nhỏ" disabled={zoom <= MIN_ZOOM} onClick={() => changeZoom(-ZOOM_STEP)}><Minus aria-hidden className="size-4" /></Button>
          <span aria-live="polite" className="w-11 text-center text-sm tabular-nums">{zoom}%</span>
          <Button variant="ghost" size="icon" aria-label="Phóng to" disabled={zoom >= MAX_ZOOM} onClick={() => changeZoom(ZOOM_STEP)}><Plus aria-hidden className="size-4" /></Button>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1">
        <main className="flex min-w-0 flex-1 flex-col">
          {failed ? (
            <div role="alert" className="m-auto space-y-4 p-6 text-center">
              <p className="text-lg font-semibold">Không tải được trang sách.</p>
              <p className="text-muted">Có thể mạng bị ngắt, hoặc file PDF đã được thay hay xóa.</p>
              <Button onClick={retry}>Thử lại</Button>
            </div>
          ) : opened ? (
            <FlipBook
              ref={flipBook} pdf={opened.pdf} aspect={opened.aspect} pageCount={file.pageCount} initialPage={startPage}
              single={single} zoom={zoom / 100} onPageChange={onPageChange} onMark={onMark}
            />
          ) : (
            <p role="status" className="m-auto flex items-center gap-2 text-muted"><LoaderCircle aria-hidden className="size-5 animate-spin" />Đang mở sách…</p>
          )}
        </main>
        <QuotePanel
          ref={quotePanel} open={quoting} onClose={() => setQuoting(false)} userId={userId} book={book} timezone={timezone}
          page={shownPage} quotes={quotes}
        />
      </div>

      <footer className="flex items-center gap-2 border-t border-line bg-surface px-2 py-2 short:py-0.5 sm:px-4">
        <Button variant="ghost" size="icon" aria-label="Trang trước" disabled={!ready || spread === 0} onClick={() => flipBook.current?.flip(-1)}><ChevronLeft aria-hidden className="size-5" /></Button>
        <PageSlider key={`slider-${shownPage}`} page={shownPage} pageCount={file.pageCount} disabled={!ready} onPick={(next) => flipBook.current?.goTo(next)} />
        <PageInput key={`input-${shownPage}`} page={shownPage} pageCount={file.pageCount} disabled={!ready} onPick={(next) => flipBook.current?.goTo(next)} />
        <Button variant="ghost" size="icon" aria-label="Trang sau" disabled={!ready || spread >= lastSpread(file.pageCount, single)} onClick={() => flipBook.current?.flip(1)}><ChevronRight aria-hidden className="size-5" /></Button>
      </footer>
    </div>
  );
}

type PickerProps = { page: number; pageCount: number; disabled: boolean; onPick: (page: number) => void };

/** Moves the book when released, not at every step of a drag. */
function PageSlider({ page, pageCount, disabled, onPick }: PickerProps) {
  const [value, setValue] = useState(page);
  const commit = () => { if (value !== page) onPick(value); };
  return (
    <input
      type="range" min={1} max={pageCount} value={value} disabled={disabled} aria-label="Chọn nhanh trang" aria-valuetext={`Trang ${value}`}
      onChange={(event) => setValue(Number(event.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={commit}
      className="min-w-0 flex-1 accent-accent"
    />
  );
}

function PageInput({ page, pageCount, disabled, onPick }: PickerProps) {
  function commit(input: HTMLInputElement) {
    const picked = input.valueAsNumber;
    input.value = String(page);
    if (!Number.isNaN(picked) && picked !== page) onPick(picked);
  }
  return (
    <span className="flex items-center gap-1.5 text-sm tabular-nums text-muted">
      <span className="hidden sm:inline">Trang</span>
      <input
        type="number" min={1} max={pageCount} defaultValue={page} disabled={disabled} aria-label="Trang hiện tại" inputMode="numeric"
        onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} onBlur={(event) => commit(event.currentTarget)}
        className="min-h-10 w-16 rounded-lg border border-line-strong bg-surface px-2 text-center text-ink"
      />
      <span>/ {pageCount}</span>
    </span>
  );
}
