"use client";

import { Field, Select } from "./form";

export function BookSelect({ books, value, onChange, error, required, label = "Sách liên quan" }: {
  books: { id: string; title: string; author: string | null }[]; value: string; onChange: (value: string) => void;
  error?: string; required?: boolean; label?: string;
}) {
  return (
    <Field label={label} error={error} required={required}>
      {(props) => (
        <Select
          {...props} value={value} onChange={(event) => onChange(event.target.value)}
          placeholder={required ? "Chọn sách" : "Không gắn với sách"}
          options={books.map((b) => ({ value: b.id, label: b.author ? `${b.title} — ${b.author}` : b.title }))}
        />
      )}
    </Field>
  );
}
