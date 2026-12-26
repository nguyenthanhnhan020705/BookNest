"use client";

import { useEffect, useRef, useState } from "react";
import type { z } from "zod";
import type { ActionResult } from "@/lib/result";
import { fieldErrorsOf } from "@/lib/validation";
import { useToast } from "./toast";

/** What the browser could not read, such as "12e" as a number, reaches the form data as an empty value. */
function unreadableFields(form: HTMLFormElement): Record<string, string> {
  const inputs = [...form.elements].filter((item): item is HTMLInputElement => item instanceof HTMLInputElement);
  return Object.fromEntries(inputs.filter((item) => item.validity.badInput).map((item) => [item.name, "Giá trị này không hợp lệ."]));
}

/**
 * Validates with the shared schema, then calls the server action. What the user
 * typed stays in the form on any failure.
 * `const { submit, pending, error, fieldErrors } = useSubmit(bookSchema, createBook, { success: "Đã thêm sách", onSuccess })`
 * Give `submit` the form element too: unreadable numbers are then reported and the first wrong field gets the focus.
 * `onSuccess` also gets `here`: false when the user has already gone to another page and must not be pulled back.
 * Set `leaves` when `onSuccess` goes to another page: the form stays busy, so a second press cannot save twice.
 */
export function useSubmit<S extends z.ZodType, T>(
  schema: S,
  action: (input: z.input<S>) => Promise<ActionResult<T>>,
  options: { success: string | (() => string | undefined); onSuccess?: (data: T, here: boolean) => void; leaves?: boolean },
) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const toast = useToast();
  const lastForm = useRef<HTMLFormElement>(null);
  const here = useRef(false);

  useEffect(() => {
    here.current = true;
    return () => { here.current = false; };
  }, []);

  useEffect(() => {
    if (Object.keys(fieldErrors).length > 0) lastForm.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [fieldErrors]);

  async function submit(input: unknown, form?: HTMLFormElement) {
    if (pending) return;
    lastForm.current = form ?? null;
    setError(undefined);
    setFieldErrors({});
    const parsed = schema.safeParse(input);
    const unreadable = form ? unreadableFields(form) : {};
    if (!parsed.success || Object.keys(unreadable).length > 0) {
      setFieldErrors({ ...(parsed.error && fieldErrorsOf(parsed.error)), ...unreadable });
      setError("Vui lòng kiểm tra lại thông tin đã nhập.");
      return;
    }
    setPending(true);
    let leaving = false;
    try {
      const result = await action(input as z.input<S>);
      if (!result.ok) {
        setFieldErrors(result.fieldErrors ?? {});
        setError(result.error);
        return;
      }
      const message = typeof options.success === "string" ? options.success : options.success();
      if (message) toast(message);
      leaving = options.leaves ?? false;
      options.onSuccess?.(result.data, here.current);
    } catch {
      setError("Không kết nối được máy chủ. Nội dung bạn nhập vẫn còn ở đây, vui lòng thử lại.");
    } finally {
      if (!leaving) setPending(false);
    }
  }

  return { submit, pending, error, fieldErrors };
}
