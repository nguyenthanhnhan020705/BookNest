"use client";

import { FileCheck2, FileUp, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { ProgressBar } from "@/components/ui/display";
import { Field, FormError, Input, Select } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { useHydrated } from "@/components/ui/use-hydrated";
import { useSubmit } from "@/components/ui/use-submit";
import { readPdf, sendPdf, uploadMessage, type LocalPdf } from "@/features/reader/upload";
import { cutText } from "@/lib/names";
import { BOOK_STATUS_LABELS, toOptions } from "@/lib/labels";
import { createBook, deleteBook } from "./actions";
import { isSameGenre, suggestGenres } from "./genres";
import { bookSchema } from "./schema";

/** "Nha_gia-kim (ban dep).pdf" -> "Nha gia kim (ban dep)" */
const titleFrom = (fileName: string) => cutText(fileName.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim(), 300);

const CANCELLED = { ok: false as const, error: "Đã hủy thêm sách." };

/** The few things needed to start; the edit page has the rest. */
export function NewBookForm({ genres }: { genres: string[] }) {
  const router = useRouter();
  const toast = useToast();
  const [title, setTitle] = useState("");
  /** The title came from the file, so another file may replace it. */
  const [autoTitle, setAutoTitle] = useState(false);
  const [genre, setGenre] = useState("");
  const pdfInput = useRef<HTMLInputElement>(null);
  const [pdfName, setPdfName] = useState<string>();
  const [pdfError, setPdfError] = useState<string>();
  const [pageCount, setPageCount] = useState<number>();
  /** The file being checked or already checked, so that saving does not read it again. */
  const reading = useRef<{ file: File; pdf: Promise<LocalPdf> }>(null);
  const uploadFailed = useRef(false);
  /** Aborted by the cancel button, not by going to another page: the upload then goes on. */
  const saving = useRef<AbortController>(null);
  const ready = useHydrated();
  const [dragging, setDragging] = useState(false);
  const [percent, setPercent] = useState<number | null>(null);

  const { submit, pending, error, fieldErrors } = useSubmit(
    bookSchema,
    async (input) => {
      const { signal } = (saving.current = new AbortController());
      const file = pdfInput.current?.files?.[0];
      let pdf: LocalPdf | undefined;
      if (file) {
        try {
          pdf = await read(file);
        } catch (failure) {
          return { ok: false, error: "Vui lòng kiểm tra lại file PDF.", fieldErrors: { pdf: uploadMessage(failure) } };
        }
      }
      if (signal.aborted) return CANCELLED;
      const result = await createBook({ ...input, totalPages: pdf?.pageCount });
      if (result.ok && pdf && !signal.aborted) {
        setPercent(0);
        try {
          await sendPdf(result.data.id, pdf, setPercent, signal);
        } catch (failure) {
          if (signal.aborted) return undo(result.data.id);
          uploadFailed.current = true;
          // The book exists by now; its page has a button to upload the file again.
          toast(`Đã thêm sách nhưng chưa tải được PDF. ${uploadMessage(failure)}`, "error");
        }
      }
      if (result.ok && signal.aborted) return undo(result.data.id);
      return result;
    },
    {
      success: () => (uploadFailed.current ? undefined : "Đã thêm sách"),
      leaves: true, onSuccess: ({ id }, here) => { if (here) router.replace(`/library/${id}`); },
    },
  );

  /** The book was already created when the user pressed cancel. */
  async function undo(id: string) {
    const removed = await deleteBook(id).catch(() => null);
    toast(removed?.ok ? CANCELLED.error : "Chưa hủy được: sách vẫn còn trong Thư viện.", removed?.ok ? "success" : "error");
    return CANCELLED;
  }

  function read(file: File): Promise<LocalPdf> {
    if (reading.current?.file !== file) reading.current = { file, pdf: readPdf(file) };
    return reading.current.pdf;
  }

  /** Says at once when a file cannot be used, instead of after the form is filled in. */
  async function pickPdf() {
    const file = pdfInput.current?.files?.[0];
    setPdfName(file?.name);
    setPdfError(undefined);
    setPageCount(undefined);
    if (autoTitle || !title.trim()) {
      setTitle(file ? titleFrom(file.name) : "");
      setAutoTitle(Boolean(file));
    }
    if (!file) return;
    const isCurrent = () => pdfInput.current?.files?.[0] === file;
    try {
      const { pageCount: pages } = await read(file);
      if (isCurrent()) setPageCount(pages);
    } catch (failure) {
      if (isCurrent()) setPdfError(uploadMessage(failure));
    }
  }

  const PdfIcon = pdfName ? FileCheck2 : FileUp;

  return (
    <form
      noValidate className="max-w-2xl"
      onSubmit={(event) => { event.preventDefault(); void submit(Object.fromEntries(new FormData(event.currentTarget)), event.currentTarget); }}
    >
      {/* What is typed before React takes over would disappear. */}
      <fieldset disabled={!ready} className="min-w-0 space-y-5">
      <Field label="File PDF" error={fieldErrors.pdf ?? pdfError} hint="Tối đa 50 MB. Tên sách và ảnh bìa được lấy từ file.">
        {(props) => (
          <div
            onDragEnter={() => setDragging(true)} onDragLeave={() => setDragging(false)} onDrop={() => setDragging(false)}
            className={cn(
              "relative flex min-h-40 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line-strong bg-surface p-6 text-center transition-colors",
              "hover:bg-sunken has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent has-aria-invalid:border-danger",
              dragging && "border-accent bg-accent-soft",
            )}
          >
            <PdfIcon aria-hidden className="size-8 text-accent" />
            <span className="font-medium [overflow-wrap:anywhere]">{pdfName ?? "Chọn file hoặc kéo thả vào đây"}</span>
            {pageCount !== undefined && <span className="text-sm text-muted">{pageCount} trang</span>}
            {/* Covers the whole box, so clicking and dropping both use the browser's own file input. */}
            <input
              {...props} ref={pdfInput} type="file" accept="application/pdf,.pdf" onChange={() => void pickPdf()}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
          </div>
        )}
      </Field>
      {pdfName && !pending && (
        <Button variant="ghost" size="sm" className="-mt-2" onClick={() => { if (pdfInput.current) pdfInput.current.value = ""; void pickPdf(); }}>
          <X aria-hidden className="size-4" />Bỏ file
        </Button>
      )}
      <Field label="Tên sách" required error={fieldErrors.title}>
        {(props) => <Input {...props} name="title" maxLength={300} value={title} onChange={(event) => { setTitle(event.target.value); setAutoTitle(false); }} />}
      </Field>
      <Field label="Trạng thái" error={fieldErrors.status}>
        {(props) => <Select {...props} name="status" options={toOptions(BOOK_STATUS_LABELS)} />}
      </Field>
      <div className="space-y-3">
        <Field label="Thể loại" error={fieldErrors.genre} hint="Chọn một gợi ý bên dưới hoặc tự nhập">
          {(props) => <Input {...props} name="genre" autoComplete="off" value={genre} onChange={(event) => setGenre(event.target.value)} />}
        </Field>
        <div role="group" aria-label="Gợi ý thể loại" className="flex flex-wrap gap-2">
          {suggestGenres(genres, genre).map((name) => {
            const picked = isSameGenre(name, genre);
            return (
              <button
                key={name} type="button" aria-pressed={picked} onClick={() => setGenre(picked ? "" : name)}
                className={cn(
                  "min-h-9 max-w-full rounded-full border px-3.5 text-sm transition-colors [overflow-wrap:anywhere]",
                  picked ? "border-accent bg-accent font-medium text-on-accent" : "border-line-strong bg-surface hover:bg-sunken",
                )}
              >
                {name}
              </button>
            );
          })}
        </div>
      </div>
      {percent !== null && pending && <ProgressBar value={percent} label="Đang tải PDF lên" />}
      <FormError>{error}</FormError>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" pending={pending}>{!pending ? "Thêm sách" : percent === null ? "Đang lưu…" : "Đang tải PDF…"}</Button>
        <ButtonLink variant="secondary" href="/library" onClick={() => saving.current?.abort()}>Hủy</ButtonLink>
      </div>
      </fieldset>
    </form>
  );
}
