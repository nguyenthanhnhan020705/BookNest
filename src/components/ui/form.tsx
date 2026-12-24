"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "./cn";

const CONTROL =
  "w-full min-w-0 rounded-lg border border-line-strong bg-surface px-3 text-base text-ink placeholder:text-muted sm:text-sm aria-invalid:border-danger";

type ControlProps = { id: string; "aria-invalid"?: true; "aria-describedby"?: string };

/**
 * Label, hint and error around one control:
 * `<Field label="Tên sách" error={errors.title}>{(p) => <Input {...p} name="title" />}</Field>`
 */
export function Field({ label, hint, error, required, className, children }: {
  label: string; hint?: string; error?: string; required?: boolean; className?: string;
  children: (props: ControlProps) => ReactNode;
}) {
  const id = useId();
  const message = error ?? hint;
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
        {required && <span className="text-danger" title="Bắt buộc"> *</span>}
      </label>
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": message ? `${id}-message` : undefined,
      })}
      {message && (
        <p id={`${id}-message`} className={cn("text-sm", error ? "text-danger" : "text-muted")}>{message}</p>
      )}
    </div>
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(CONTROL, "h-11", className)} {...props} />;
}

export function Textarea({ className, rows = 4, ...props }: ComponentProps<"textarea">) {
  return <textarea rows={rows} className={cn(CONTROL, "py-2 leading-relaxed", className)} {...props} />;
}

export function Select({ className, options, placeholder, ...props }: ComponentProps<"select"> & {
  options: { value: string; label: string }[];
  /** Adds an empty first option. */
  placeholder?: string;
}) {
  return (
    <select className={cn(CONTROL, "h-11", className)} {...props}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function FormError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">{children}</p>;
}
