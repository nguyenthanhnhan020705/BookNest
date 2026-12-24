"use client";

import { Pencil, Plus, Tag, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/display";
import { Field, FormError, Input } from "@/components/ui/form";
import { useSubmit } from "@/components/ui/use-submit";
import { normalizeTagName } from "@/lib/names";
import { createTag, deleteTag, renameTag } from "./actions";
import type { TagUsage } from "./manage";
import { renameTagSchema, tagSchema } from "./manage-schema";

function NewTagForm() {
  const [name, setName] = useState("");
  const { submit, pending, error, fieldErrors } = useSubmit(tagSchema, createTag, {
    success: "Đã thêm thẻ", onSuccess: () => setName(""),
  });
  return (
    <form noValidate className="mb-4 flex max-w-md items-start gap-2" onSubmit={(event) => { event.preventDefault(); void submit({ name }); }}>
      <Field label="Thẻ mới" className="flex-1" error={fieldErrors.name ?? error}>
        {(props) => <Input {...props} value={name} maxLength={50} autoComplete="off" onChange={(e) => setName(e.target.value)} />}
      </Field>
      <Button type="submit" className="mt-6.5 shrink-0" pending={pending}><Plus aria-hidden className="size-4" />Thêm thẻ</Button>
    </form>
  );
}

function RenameTagForm({ tag, tags, onDone }: { tag: TagUsage; tags: TagUsage[]; onDone: () => void }) {
  const [name, setName] = useState(tag.name);
  const [target, setTarget] = useState<TagUsage>();
  const { submit, pending, error, fieldErrors } = useSubmit(
    renameTagSchema, (input) => renameTag(tag.id, input),
    { success: target ? "Đã gộp thẻ" : "Đã đổi tên thẻ", onSuccess: onDone },
  );

  if (target) {
    return (
      <div className="space-y-4">
        <p>
          Bạn đã có thẻ <strong>#{target.name}</strong>. Gộp <strong>#{tag.name}</strong> vào thẻ đó? {tag.notes} ghi chú và{" "}
          {tag.highlights} trích dẫn sẽ chuyển sang #{target.name}, còn thẻ #{tag.name} bị xóa. Không thể hoàn tác việc gộp.
        </p>
        <FormError>{error}</FormError>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" disabled={pending} onClick={() => setTarget(undefined)}>Chọn tên khác</Button>
          <Button pending={pending} onClick={() => submit({ name, merge: true })}>{pending ? "Đang gộp…" : "Gộp thẻ"}</Button>
        </div>
      </div>
    );
  }
  return (
    <form
      noValidate className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const existing = tags.find((other) => other.id !== tag.id && normalizeTagName(other.name) === normalizeTagName(name));
        if (existing) setTarget(existing);
        else void submit({ name, merge: false });
      }}
    >
      <Field label="Tên thẻ" required error={fieldErrors.name}>
        {(props) => <Input {...props} value={name} maxLength={50} autoFocus autoComplete="off" onChange={(e) => setName(e.target.value)} />}
      </Field>
      <FormError>{error}</FormError>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>Hủy</Button>
        <Button type="submit" pending={pending}>{pending ? "Đang lưu…" : "Đổi tên"}</Button>
      </div>
    </form>
  );
}

export function TagManager({ tags }: { tags: TagUsage[] }) {
  const [editing, setEditing] = useState<TagUsage>();
  const close = () => setEditing(undefined);
  return (
    <section aria-labelledby="tags-heading">
      <h2 id="tags-heading" className="mb-4 text-xl font-semibold">Thẻ ({tags.length})</h2>
      <NewTagForm />
      {tags.length === 0 ? (
        <EmptyState icon={Tag} title="Chưa có thẻ nào" description="Thẻ cũng được tạo tự động khi bạn gắn tên mới vào ghi chú hoặc trích dẫn." />
      ) : (
        <ul className="grid gap-x-6 sm:grid-cols-2">
          {tags.map((tag) => (
            <li key={tag.id} className="flex min-w-0 items-center justify-between gap-2 border-b border-line py-1.5">
              <div className="min-w-0 [overflow-wrap:anywhere]">
                <Link className="font-medium hover:underline" href={`/topics/tags/${tag.id}`}>#{tag.name}</Link>
                <p className="text-sm text-muted">{tag.notes} ghi chú · {tag.highlights} trích dẫn</p>
              </div>
              <div className="flex shrink-0">
                <Button size="icon" variant="ghost" aria-label={`Đổi tên thẻ ${tag.name}`} onClick={() => setEditing(tag)}><Pencil aria-hidden className="size-4" /></Button>
                <ConfirmDialog
                  title={`Xóa thẻ “${tag.name}”?`} successMessage="Đã xóa thẻ"
                  description={`Thẻ sẽ được gỡ khỏi ${tag.notes} ghi chú và ${tag.highlights} trích dẫn. Nội dung của chúng được giữ nguyên.`}
                  onConfirm={() => deleteTag(tag.id)}
                  trigger={(open) => <Button size="icon" variant="ghost" aria-label={`Xóa thẻ ${tag.name}`} onClick={open}><Trash2 aria-hidden className="size-4" /></Button>}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={editing !== undefined} onClose={close} title="Đổi tên thẻ">
        {editing && <RenameTagForm tag={editing} tags={tags} onDone={close} />}
      </Dialog>
    </section>
  );
}
