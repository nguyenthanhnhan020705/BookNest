import { z } from "zod";
import { dateString, optionalId, optionalText, requiredText } from "@/lib/validation";

export const journalSchema = z.object({
  title: optionalText(200),
  entryDate: dateString,
  bookId: optionalId,
  content: requiredText(100_000, "Vui lòng viết nội dung nhật ký."),
  feelings: optionalText(20_000),
  lessons: optionalText(20_000),
});

export type JournalInput = z.input<typeof journalSchema>;
