import { z } from "zod";
import { idList, optionalDate, optionalInt, optionalText, requiredText } from "@/lib/validation";

export const BOOK_STATUSES = ["want_to_read", "reading", "completed", "paused", "dropped"] as const;
export const MAX_PAGES = 100_000;
export const MAX_COVER_BYTES = 4 * 1024 * 1024;
export const COVER_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];

export const statusSchema = z.enum(BOOK_STATUSES, { error: "Trạng thái không hợp lệ." });

export const ratingSchema = optionalInt(1, 5, "Đánh giá từ 1 đến 5.");

export const bookSchema = z
  .object({
    title: requiredText(300, "Vui lòng nhập tên sách."),
    author: optionalText(300),
    isbn: optionalText(20).refine(
      (value) => value === null || /^(\d{9}[\dXx]|\d{13})$/.test(value.replace(/[-\s]/g, "")),
      "ISBN gồm 10 hoặc 13 chữ số.",
    ),
    publisher: optionalText(200),
    publishedYear: optionalInt(1, 2100, "Năm xuất bản là số nguyên từ 1 đến 2100."),
    genre: optionalText(100),
    totalPages: optionalInt(1, MAX_PAGES, `Tổng số trang là số nguyên từ 1 đến ${MAX_PAGES}.`),
    language: optionalText(50),
    description: optionalText(5000),
    status: statusSchema.default("want_to_read"),
    rating: ratingSchema,
    startedOn: optionalDate,
    finishedOn: optionalDate,
    /** Left out by the forms for now: a save without it keeps what the record already has. */
    topicIds: idList.unwrap().optional(),
  })
  .refine((b) => !b.startedOn || !b.finishedOn || b.finishedOn >= b.startedOn, {
    path: ["finishedOn"],
    message: "Ngày hoàn thành không được trước ngày bắt đầu.",
  });

export const BOOK_SORTS = {
  created: "Mới thêm",
  updated: "Mới cập nhật",
  title: "Tên sách",
  author: "Tác giả",
  progress: "Tiến độ",
} as const;
export type BookSort = keyof typeof BOOK_SORTS;
