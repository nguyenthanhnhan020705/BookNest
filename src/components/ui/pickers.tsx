"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { cleanName, normalizeTagName } from "@/lib/names";
import { Badge } from "./display";
import { Field, Input, Select } from "./form";

/** Tags by name; new names are created when the form is saved. */
export function TagInput({ value, onChange, suggestions, error }: {
  value: string[]; onChange: (value: string[]) => void; suggestions: { name: string }[]; error?: string;
}) {
  const [text, setText] = useState("");
  const listId = useId();

  function add(raw: string) {
    const names = raw.split(",").map(cleanName).filter(Boolean);
    const next = [...value];
    for (const name of names) {
      if (!next.some((tag) => normalizeTagName(tag) === normalizeTagName(name))) next.push(name);
    }
    if (next.length !== value.length) onChange(next);
    setText("");
  }

  return (
    <div className="space-y-2">
      <Field label="Thẻ" hint="Nhấn Enter hoặc dấu phẩy để thêm thẻ" error={error}>
        {(props) => (
          <Input
            {...props} value={text} list={listId} maxLength={50} autoComplete="off"
            onChange={(event) => (event.target.value.includes(",") ? add(event.target.value) : setText(event.target.value))}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); add(text); }
            }}
            onBlur={() => { if (text.trim()) add(text); }}
          />
        )}
      </Field>
      <datalist id={listId}>{suggestions.map((s) => <option key={s.name} value={s.name} />)}</datalist>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {value.map((tag) => (
            <li key={tag}>
              <Badge>
                #{tag}
                <button type="button" aria-label={`Bỏ thẻ ${tag}`} className="-mr-1 rounded-full p-1" onClick={() => onChange(value.filter((t) => t !== tag))}>
                  <X aria-hidden className="size-3" />
                </button>
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function TopicPicker({ topics, value, onChange, error }: {
  topics: { id: string; name: string }[]; value: string[]; onChange: (value: string[]) => void; error?: string;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">Chủ đề</legend>
      {topics.length === 0 && (
        <p className="text-sm text-muted">Bạn chưa có chủ đề nào. <Link className="text-accent underline" href="/topics">Tạo chủ đề</Link></p>
      )}
      <div className="flex flex-wrap gap-2">
        {topics.map((topic) => (
          <label key={topic.id} className="flex min-h-9 cursor-pointer items-center gap-2 rounded-full border border-line-strong px-3 text-sm has-checked:border-accent has-checked:bg-accent-soft">
            <input
              type="checkbox" className="accent-accent" checked={value.includes(topic.id)}
              onChange={(event) => onChange(event.target.checked ? [...value, topic.id] : value.filter((id) => id !== topic.id))}
            />
            {topic.name}
          </label>
        ))}
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
    </fieldset>
  );
}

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
