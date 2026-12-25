import { z } from "zod";

export const scheduleSchema = z.object({
  readAt: z.string({ error: "Vui lòng chọn giờ đọc." }).regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Vui lòng chọn giờ đọc."),
  weekdays: z
    .array(z.number().int().min(1).max(7), { error: "Vui lòng chọn ngày đọc." })
    .min(1, "Vui lòng chọn ít nhất một ngày.")
    .transform((days) => [...new Set(days)].sort((a, b) => a - b)),
  enabled: z.boolean(),
});

export type ScheduleInput = z.input<typeof scheduleSchema>;
