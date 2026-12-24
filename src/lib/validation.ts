import { z } from "zod";
import { isValidDate } from "./dates";
import { stripNul } from "./names";

const blankToNull = (value: unknown) => (typeof value === "string" && value.trim() === "" ? null : value ?? null);

/** Blank strings become null. */
export const optionalText = (max: number) =>
  z.preprocess(blankToNull, z.string().overwrite(stripNul).trim().max(max, `Tối đa ${max} ký tự.`).nullable());

export const requiredText = (max: number, message: string) =>
  z.string({ error: message }).overwrite(stripNul).trim().min(1, message).max(max, `Tối đa ${max} ký tự.`);

/** Accepts numbers or numeric strings from inputs; blank becomes null. */
export const optionalInt = (min: number, max: number, message: string) =>
  z.preprocess(blankToNull, z.coerce.number({ error: message }).int(message).min(min, message).max(max, message).nullable());

/** Blank becomes undefined, which coerces to NaN and is rejected (null would coerce to 0). */
export const requiredInt = (min: number, max: number, message: string) =>
  z.preprocess(
    (value) => blankToNull(value) ?? undefined,
    z.coerce.number({ error: message }).int(message).min(min, message).max(max, message),
  );

export const dateString = z.string({ error: "Vui lòng chọn ngày." }).refine(isValidDate, "Ngày không hợp lệ.");
export const optionalDate = z.preprocess(blankToNull, dateString.nullable());
export const optionalId = z.preprocess(blankToNull, z.uuid("Lựa chọn không hợp lệ.").nullable());
export const idList = z.array(z.uuid("Lựa chọn không hợp lệ.")).max(50).default([]);
export const tagList = z.array(z.string().overwrite(stripNul).trim().min(1).max(50, "Mỗi thẻ tối đa 50 ký tự.")).max(30, "Tối đa 30 thẻ.").default([]);

/** Only http(s), so that a saved link can never run a script. */
export const optionalUrl = z.preprocess(
  blankToNull,
  z.url({ protocol: /^https?$/, error: "Đường dẫn phải bắt đầu bằng http:// hoặc https://." }).max(2000).nullable(),
);

export const isUuid = (value: unknown): value is string => z.uuid().safeParse(value).success;

/** First issue per field, for client-side forms. */
export function fieldErrorsOf(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) result[issue.path.join(".")] ??= issue.message;
  return result;
}
