"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/form";
import { TopicPicker } from "@/components/ui/pickers";
import { useToast } from "@/components/ui/toast";
import { useSubmit } from "@/components/ui/use-submit";
import { BOOK_STATUS_LABELS, toOptions, type BookStatus } from "@/lib/labels";
import { createBook, removeCover, updateBook, uploadCover } from "./actions";
import { bookSchema, COVER_TYPES, MAX_COVER_BYTES } from "./schema";
import type { BookDetail } from "./service";

const RATINGS = [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n} sao` }));

export function BookForm({ book, topics, genres, today }: {
  book?: BookDetail; topics: { id: string; name: string }[]; genres: string[]; today: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const genreListId = useId();
  const [status, setStatus] = useState<BookStatus>(book?.status ?? "want_to_read");
  const [topicIds, setTopicIds] = useState(book?.topics.map((t) => t.id) ?? []);
  const coverInput = useRef<HTMLInputElement>(null);
  const [hasNewCover, setHasNewCover] = useState(false);
  const [coverError, setCoverError] = useState<string>();
  const [dropCover, setDropCover] = useState(false);

  /** The book itself is already saved here, so a cover problem is reported without losing the form. */
  async function saveCover(id: string) {
    const cover = coverInput.current?.files?.[0];
    let failure: string | undefined;
    try {
      if (cover) {
        const form = new FormData();
        form.set("cover", cover);
        const result = await uploadCover(id, form);
        if (!result.ok) failure = result.error;
      } else if (dropCover) {
        const result = await removeCover(id);
        if (!result.ok) failure = result.error;
      }
    } catch {
      failure = "Không kết nối được máy chủ.";
    }
    if (failure) toast(`Đã lưu sách nhưng chưa cập nhật được ảnh bìa. ${failure}`, "error");
  }

  const { submit, pending, error, fieldErrors } = useSubmit(
    bookSchema,
    async (input) => {
      const result = await (book ? updateBook(book.id, input) : createBook(input));
      if (result.ok) await saveCover(result.data.id);
      return result;
    },
    { success: book ? "Đã lưu thay đổi" : "Đã thêm sách", onSuccess: ({ id }) => router.push(`/library/${id}`) },
  );

  /** Reads the input itself: a file picked before the page became interactive fires no change event. */
  function checkCover(): boolean {
    const file = coverInput.current?.files?.[0];
    const problem = file && !COVER_TYPES.includes(file.type) ? "Hãy chọn ảnh JPG, PNG, WebP, GIF hoặc AVIF."
      : file && file.size > MAX_COVER_BYTES ? "Ảnh bìa tối đa 4 MB." : undefined;
    setCoverError(problem);
    setHasNewCover(Boolean(file) && !problem);
    return !problem;
  }

  return (
    <form
      noValidate className="max-w-3xl space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (!checkCover()) return;
        void submit({ ...Object.fromEntries(new FormData(event.currentTarget)), topicIds });
      }}
    >
      <Field label="Tên sách" required error={fieldErrors.title}>
        {(props) => <Input {...props} name="title" defaultValue={book?.title} maxLength={300} />}
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Tác giả" error={fieldErrors.author}>
          {(props) => <Input {...props} name="author" defaultValue={book?.author ?? ""} />}
        </Field>
        <Field label="Thể loại" error={fieldErrors.genre}>
          {(props) => <Input {...props} name="genre" list={genreListId} defaultValue={book?.genre ?? ""} />}
        </Field>
        <datalist id={genreListId}>{genres.map((genre) => <option key={genre} value={genre} />)}</datalist>
        <Field label="Tổng số trang" error={fieldErrors.totalPages} hint="Cần có để tính phần trăm tiến độ">
          {(props) => <Input {...props} name="totalPages" type="number" inputMode="numeric" min={1} defaultValue={book?.totalPages ?? ""} />}
        </Field>
        <Field label="Trạng thái" error={fieldErrors.status}>
          {(props) => (
            <Select
              {...props} name="status" value={status} options={toOptions(BOOK_STATUS_LABELS)}
              onChange={(event) => setStatus(event.target.value as BookStatus)}
            />
          )}
        </Field>
        <Field label="Ngày bắt đầu đọc" error={fieldErrors.startedOn}>
          {(props) => <Input {...props} name="startedOn" type="date" max={today} defaultValue={book?.startedOn ?? ""} />}
        </Field>
        {status === "completed" && (
          <Field label="Ngày hoàn thành" error={fieldErrors.finishedOn} hint="Để trống sẽ dùng ngày hôm nay">
            {(props) => <Input {...props} name="finishedOn" type="date" max={today} defaultValue={book?.finishedOn ?? ""} />}
          </Field>
        )}
        <Field label="Đánh giá cá nhân" error={fieldErrors.rating}>
          {(props) => <Select {...props} name="rating" placeholder="Chưa đánh giá" options={RATINGS} defaultValue={book?.rating ?? ""} />}
        </Field>
        <Field label="Ngôn ngữ" error={fieldErrors.language}>
          {(props) => <Input {...props} name="language" defaultValue={book?.language ?? ""} />}
        </Field>
        <Field label="Nhà xuất bản" error={fieldErrors.publisher}>
          {(props) => <Input {...props} name="publisher" defaultValue={book?.publisher ?? ""} />}
        </Field>
        <Field label="Năm xuất bản" error={fieldErrors.publishedYear}>
          {(props) => <Input {...props} name="publishedYear" type="number" inputMode="numeric" defaultValue={book?.publishedYear ?? ""} />}
        </Field>
        <Field label="ISBN" error={fieldErrors.isbn}>
          {(props) => <Input {...props} name="isbn" defaultValue={book?.isbn ?? ""} />}
        </Field>
      </div>
      <Field label="Mô tả" error={fieldErrors.description}>
        {(props) => <Textarea {...props} name="description" defaultValue={book?.description ?? ""} />}
      </Field>
      <TopicPicker topics={topics} value={topicIds} onChange={setTopicIds} error={fieldErrors.topicIds} />
      <Field
        label={book?.coverUpdatedAt ? "Thay ảnh bìa" : "Ảnh bìa"} error={coverError}
        hint="JPG, PNG, WebP, GIF hoặc AVIF, tối đa 4 MB"
      >
        {(props) => (
          <Input {...props} ref={coverInput} type="file" accept={COVER_TYPES.join(",")} className="py-2" onChange={checkCover} />
        )}
      </Field>
      {book?.coverUpdatedAt && !hasNewCover && (
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-accent" checked={dropCover} onChange={(event) => setDropCover(event.target.checked)} />
          Bỏ ảnh bìa hiện tại
        </label>
      )}
      <FormError>{error}</FormError>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" pending={pending}>{pending ? "Đang lưu…" : book ? "Lưu thay đổi" : "Thêm sách"}</Button>
        <ButtonLink variant="secondary" href={book ? `/library/${book.id}` : "/library"}>Hủy</ButtonLink>
      </div>
    </form>
  );
}
