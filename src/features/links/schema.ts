import { z } from "zod";
import { optionalText } from "@/lib/validation";

export const linkReasonSchema = z.object({ reason: optionalText(1000) });

export const linkSchema = linkReasonSchema.extend({
  noteId: z.uuid("Ghi chú không hợp lệ."),
  otherId: z.uuid("Vui lòng chọn một ghi chú."),
});

export type LinkInput = z.input<typeof linkSchema>;
export type LinkReasonInput = z.input<typeof linkReasonSchema>;
