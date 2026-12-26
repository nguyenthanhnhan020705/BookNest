import { z } from "zod";
import { MAX_PAGES } from "@/features/books/schema";
import { dateString, optionalInt, optionalText, requiredInt } from "@/lib/validation";

export const sessionSchema = z
  .object({
    bookId: z.uuid("Vui lòng chọn sách."),
    readOn: dateString,
    startPage: requiredInt(1, MAX_PAGES, "Trang bắt đầu là số nguyên từ 1 đến 100000."),
    endPage: requiredInt(1, MAX_PAGES, "Trang kết thúc là số nguyên từ 1 đến 100000."),
    minutes: optionalInt(1, 1440, "Thời lượng từ 1 đến 1440 phút."),
    note: optionalText(2000),
  })
  .refine((s) => s.endPage >= s.startPage, {
    path: ["endPage"],
    message: "Trang kết thúc không được nhỏ hơn trang bắt đầu.",
  });
