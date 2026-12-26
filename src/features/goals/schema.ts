import { z } from "zod";
import { GOAL_TYPE_LABELS, type GoalType } from "@/lib/labels";
import { dateString, optionalDate, requiredInt } from "@/lib/validation";

/** Largest value that makes sense for each type. */
export const GOAL_MAX: Record<GoalType, number> = {
  books_per_year: 1000,
  books_per_month: 100,
  pages_per_month: 100_000,
  pages_per_day: 5000,
  minutes_per_day: 1440,
  days_per_week: 7,
};

const types = Object.keys(GOAL_TYPE_LABELS) as [GoalType, ...GoalType[]];

export const goalSchema = z
  .object({
    type: z.enum(types, { error: "Vui lòng chọn loại mục tiêu." }),
    target: requiredInt(1, Number.MAX_SAFE_INTEGER, "Mục tiêu phải là số nguyên lớn hơn 0."),
    startsOn: dateString,
    endsOn: optionalDate,
  })
  .superRefine((value, ctx) => {
    const max = GOAL_MAX[value.type];
    if (value.target > max) {
      ctx.addIssue({ code: "custom", path: ["target"], message: `Loại mục tiêu này tối đa ${max}.` });
    }
    if (value.endsOn && value.endsOn < value.startsOn) {
      ctx.addIssue({ code: "custom", path: ["endsOn"], message: "Ngày kết thúc phải từ ngày bắt đầu trở đi." });
    }
  });

export type GoalInput = z.input<typeof goalSchema>;
