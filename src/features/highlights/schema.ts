import { z } from "zod";
import { dateString, optionalId, optionalInt, optionalText, requiredText, tagList } from "@/lib/validation";

export const highlightSchema = z.object({
  quote: requiredText(10_000, "Vui lòng nhập nội dung trích dẫn."),
  bookId: optionalId,
  source: optionalText(300),
  page: optionalInt(1, 100_000, "Số trang phải là số nguyên dương."),
  comment: optionalText(20_000),
  savedOn: dateString,
  tags: tagList,
  isFavorite: z.boolean().default(false),
});
