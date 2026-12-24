"use client";

import { useState } from "react";
import type { z } from "zod";
import type { ActionResult } from "@/lib/result";
import { fieldErrorsOf } from "@/lib/validation";
import { useToast } from "./toast";

/**
 * Validates with the shared schema, then calls the server action. What the user
 * typed stays in the form on any failure.
 * `const { submit, pending, error, fieldErrors } = useSubmit(bookSchema, createBook, { success: "Đã thêm sách", onSuccess })`
 */
export function useSubmit<S extends z.ZodType, T>(
  schema: S,
  action: (input: z.input<S>) => Promise<ActionResult<T>>,
  options: { success: string; onSuccess?: (data: T) => void },
) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const toast = useToast();

  async function submit(input: unknown) {
    if (pending) return;
    setError(undefined);
    setFieldErrors({});
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      setFieldErrors(fieldErrorsOf(parsed.error));
      setError("Vui lòng kiểm tra lại thông tin đã nhập.");
      return;
    }
    setPending(true);
    try {
      const result = await action(input as z.input<S>);
      if (!result.ok) {
        setFieldErrors(result.fieldErrors ?? {});
        setError(result.error);
        return;
      }
      toast(options.success);
      options.onSuccess?.(result.data);
    } catch {
      setError("Không kết nối được máy chủ. Nội dung bạn nhập vẫn còn ở đây, vui lòng thử lại.");
    } finally {
      setPending(false);
    }
  }

  return { submit, pending, error, fieldErrors };
}
