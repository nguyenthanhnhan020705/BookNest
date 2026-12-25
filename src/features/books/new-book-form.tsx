"use client";

import { FileCheck2, FileUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { ProgressBar } from "@/components/ui/display";
import { Field, FormError, Input, Select } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { useSubmit } from "@/components/ui/use-submit";
import { readPdf, sendPdf, uploadMessage, type LocalPdf } from "@/features/reader/upload";
import { BOOK_STATUS_LABELS, toOptions } from "@/lib/labels";
import { createBook } from "./actions";
import { bookSchema } from "./schema";

/** The few things needed to start; the edit page has the rest. */
export function NewBookForm({ genres }: { genres: string[] }) {
  const router = useRouter();
  const toast = useToast();
  const genreListId = useId();
  const pdfInput = useRef<HTMLInputElement>(null);
  const [pdfName, setPdfName] = useState<string>();
  const [dragging, setDragging] = useState(false);
  const [percent, setPercent] = useState<number | null>(null);

  const { submit, pending, error, fieldErrors } = useSubmit(
    bookSchema,
    async (input) => {
      const file = pdfInput.current?.files?.[0];
      let pdf: LocalPdf | undefined;
      if (file) {
        try {
          pdf = await readPdf(file);
        } catch (failure) {
          return { ok: false, error: "Vui lòng kiểm tra lại file PDF.", fieldErrors: { pdf: uploadMessage(failure) } };
        }
      }
      const result = await createBook({ ...input, totalPages: pdf?.pageCount });
      if (result.ok && pdf) {
        setPercent(0);
        try {
          await sendPdf(result.data.id, pdf, setPercent);
        } catch (failure) {
          // The book exists by now; its page has a button to upload the file again.
          toast(`Đã thêm sách nhưng chưa tải được PDF. ${uploadMessage(failure)}`, "error");
        }
      }
      return result;
    },
    { success: "Đã thêm sách", onSuccess: ({ id }) => router.push(`/library/${id}`) },
  );

  const showPicked = () => setPdfName(pdfInput.current?.files?.[0]?.name);
  const PdfIcon = pdfName ? FileCheck2 : FileUp;

  return (
    <form
      noValidate className="max-w-2xl space-y-5"
      onSubmit={(event) => { event.preventDefault(); void submit(Object.fromEntries(new FormData(event.currentTarget))); }}
    >
      <Field label="Tên sách" required error={fieldErrors.title}>
        {(props) => <Input {...props} name="title" maxLength={300} />}
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Trạng thái" error={fieldErrors.status}>
          {(props) => <Select {...props} name="status" options={toOptions(BOOK_STATUS_LABELS)} />}
        </Field>
        <Field label="Thể loại" error={fieldErrors.genre}>
          {(props) => <Input {...props} name="genre" list={genreListId} />}
        </Field>
        <datalist id={genreListId}>{genres.map((genre) => <option key={genre} value={genre} />)}</datalist>
      </div>
      <Field label="File PDF" error={fieldErrors.pdf} hint="Tối đa 50 MB. Trang đầu của file được dùng làm bìa sách.">
        {(props) => (
          <div
            onDragEnter={() => setDragging(true)} onDragLeave={() => setDragging(false)} onDrop={() => setDragging(false)}
            className={cn(
              "relative flex min-h-40 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line-strong bg-surface p-6 text-center",
              "hover:bg-sunken has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent has-aria-invalid:border-danger",
              dragging && "border-accent bg-accent-soft",
            )}
          >
            <PdfIcon aria-hidden className="size-8 text-accent" />
            <span className="font-medium [overflow-wrap:anywhere]">{pdfName ?? "Chọn file hoặc kéo thả vào đây"}</span>
            {/* Covers the whole box, so clicking and dropping both use the browser's own file input. */}
            <input
              {...props} ref={pdfInput} type="file" accept="application/pdf,.pdf" onChange={showPicked}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
          </div>
        )}
      </Field>
      {percent !== null && pending && <ProgressBar value={percent} label="Đang tải PDF lên" />}
      <FormError>{error}</FormError>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" pending={pending}>{!pending ? "Thêm sách" : percent === null ? "Đang lưu…" : "Đang tải PDF…"}</Button>
        <ButtonLink variant="secondary" href="/library">Hủy</ButtonLink>
      </div>
    </form>
  );
}
