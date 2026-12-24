"use client";

import { useState } from "react";
import { Button } from "./button";
import { Field, Textarea } from "./form";
import { Markdown } from "./markdown";

export function MarkdownEditor({ label, value, onChange, error, required, rows = 12, placeholder }: {
  label: string; value: string; onChange: (value: string) => void;
  error?: string; required?: boolean; rows?: number; placeholder?: string;
}) {
  const [preview, setPreview] = useState(false);
  return (
    <div className="relative">
      <Button size="sm" variant="ghost" className="absolute -top-2 right-0" aria-pressed={preview} onClick={() => setPreview(!preview)}>
        {preview ? "Tiếp tục viết" : "Xem trước"}
      </Button>
      <Field label={label} error={error} required={required} hint="Hỗ trợ Markdown: **đậm**, *nghiêng*, # tiêu đề, - danh sách">
        {(props) => (
          <>
            <Textarea
              {...props} rows={rows} value={value} placeholder={placeholder} hidden={preview}
              onChange={(event) => onChange(event.target.value)}
            />
            {preview && (
              <div className="min-h-40 rounded-lg border border-line bg-paper p-4">
                {value.trim() ? <Markdown>{value}</Markdown> : <p className="text-muted">Chưa có nội dung.</p>}
              </div>
            )}
          </>
        )}
      </Field>
    </div>
  );
}
