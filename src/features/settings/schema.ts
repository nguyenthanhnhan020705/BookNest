import { z } from "zod";
import { newPassword } from "@/features/auth/schema";
import { isValidTimezone } from "@/lib/dates";
import { GOAL_MAX } from "@/features/goals/schema";
import { GOAL_TYPE_LABELS, type GoalType } from "@/lib/labels";
import { optionalInt, requiredText } from "@/lib/validation";

const goalTypes = Object.keys(GOAL_TYPE_LABELS) as [GoalType, ...GoalType[]];

export const libraryViewSchema = z.enum(["grid", "list"], "Lựa chọn không hợp lệ.");

export const profileSchema = z.object({ name: requiredText(100, "Vui lòng nhập tên hiển thị.") });

export const settingsSchema = z
  .object({
    timezone: z.string().refine(isValidTimezone, "Múi giờ không hợp lệ."),
    theme: z.enum(["system", "light", "dark"], "Lựa chọn không hợp lệ."),
    libraryView: libraryViewSchema,
    defaultGoalType: z.preprocess((v) => v || null, z.enum(goalTypes, "Lựa chọn không hợp lệ.").nullable()),
    defaultGoalTarget: optionalInt(1, 100_000, "Nhập số nguyên từ 1 đến 100.000."),
  })
  .superRefine((value, context) => {
    const issue = (path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });
    if (value.defaultGoalTarget && !value.defaultGoalType) issue("defaultGoalType", "Chọn loại mục tiêu cho giá trị này.");
    const max = value.defaultGoalType && GOAL_MAX[value.defaultGoalType];
    if (max && (value.defaultGoalTarget ?? 0) > max) issue("defaultGoalTarget", `Tối đa ${max} với loại mục tiêu này.`);
  });

export const passwordSchema = z
  .object({ current: z.string().min(1, "Vui lòng nhập mật khẩu hiện tại."), password: newPassword, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Mật khẩu nhập lại chưa khớp." });
