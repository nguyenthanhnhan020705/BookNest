"use client";

import { Pencil, Plus, Tags, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Card, EmptyState } from "@/components/ui/display";
import { Field, FormError, Input, Textarea } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { useSubmit } from "@/components/ui/use-submit";
import { normalizeTagName } from "@/lib/names";
import type { ActionResult } from "@/lib/result";
import { createTopic, deleteTopic, updateTopic } from "./actions";
import type { TopicUsage } from "./manage";
import { SUGGESTED_TOPICS, topicSchema } from "./manage-schema";

function TopicForm({ topic, onDone }: { topic?: TopicUsage; onDone: () => void }) {
  const [name, setName] = useState(topic?.name ?? "");
  const [description, setDescription] = useState(topic?.description ?? "");
  const { submit, pending, error, fieldErrors } = useSubmit(
    topicSchema,
    async (input): Promise<ActionResult<unknown>> => (topic ? updateTopic(topic.id, input) : createTopic(input)),
    { success: topic ? "Đã lưu chủ đề" : "Đã thêm chủ đề", onSuccess: onDone },
  );
  return (
    <form noValidate className="space-y-4" onSubmit={(event) => { event.preventDefault(); void submit({ name, description }); }}>
      <Field label="Tên chủ đề" required error={fieldErrors.name}>
        {(props) => <Input {...props} value={name} maxLength={80} autoFocus onChange={(e) => setName(e.target.value)} />}
      </Field>
      <Field label="Mô tả" error={fieldErrors.description}>
        {(props) => <Textarea {...props} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />}
      </Field>
      <FormError>{error}</FormError>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>Hủy</Button>
        <Button type="submit" pending={pending}>{pending ? "Đang lưu…" : "Lưu chủ đề"}</Button>
      </div>
    </form>
  );
}

function Suggestions({ topics }: { topics: TopicUsage[] }) {
  const toast = useToast();
  const [adding, setAdding] = useState<string>();
  const existing = new Set(topics.map((topic) => normalizeTagName(topic.name)));
  const names = SUGGESTED_TOPICS.filter((name) => !existing.has(normalizeTagName(name)));
  if (names.length === 0) return null;

  async function add(name: string) {
    setAdding(name);
    try {
      const result = await createTopic({ name, description: "" });
      if (result.ok) toast(`Đã thêm chủ đề ${name}`);
      else toast(result.error, "error");
    } catch {
      toast("Không kết nối được máy chủ. Vui lòng thử lại.", "error");
    } finally {
      setAdding(undefined);
    }
  }

  return (
    <div className="mt-5">
      <p className="mb-2 text-sm text-muted">Gợi ý, nhấn để thêm:</p>
      <ul className="flex flex-wrap gap-2">
        {names.map((name) => (
          <li key={name}>
            <Button size="sm" variant="secondary" aria-label={`Thêm chủ đề ${name}`} pending={adding === name} disabled={adding !== undefined} onClick={() => add(name)}>
              <Plus aria-hidden className="size-4" />{name}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TopicManager({ topics }: { topics: TopicUsage[] }) {
  const [editing, setEditing] = useState<TopicUsage | "new">();
  const close = () => setEditing(undefined);
  return (
    <section aria-labelledby="topics-heading">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 id="topics-heading" className="text-xl font-semibold">Chủ đề ({topics.length})</h2>
        <Button onClick={() => setEditing("new")}><Plus aria-hidden className="size-4" />Thêm chủ đề</Button>
      </div>
      {topics.length === 0 ? (
        <EmptyState icon={Tags} title="Chưa có chủ đề nào" description="Chủ đề nhóm sách và ghi chú theo lĩnh vực. Tạo mới hoặc chọn từ gợi ý bên dưới." />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {topics.map((topic) => (
            <li key={topic.id} className="min-w-0">
              <Card className="flex h-full items-start justify-between gap-2">
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <h3 className="font-semibold"><Link className="hover:underline" href={`/topics/${topic.id}`}>{topic.name}</Link></h3>
                  {topic.description && <p className="mt-1 text-sm text-muted">{topic.description}</p>}
                  <p className="mt-2 text-sm text-muted">{topic.books} sách · {topic.notes} ghi chú</p>
                </div>
                <div className="flex shrink-0">
                  <Button size="icon" variant="ghost" aria-label={`Sửa chủ đề ${topic.name}`} onClick={() => setEditing(topic)}><Pencil aria-hidden className="size-4" /></Button>
                  <ConfirmDialog
                    title={`Xóa chủ đề “${topic.name}”?`} successMessage="Đã xóa chủ đề"
                    description={`Chủ đề sẽ được gỡ khỏi ${topic.books} sách và ${topic.notes} ghi chú. Nội dung sách và ghi chú được giữ nguyên.`}
                    onConfirm={() => deleteTopic(topic.id)}
                    trigger={(open) => <Button size="icon" variant="ghost" aria-label={`Xóa chủ đề ${topic.name}`} onClick={open}><Trash2 aria-hidden className="size-4" /></Button>}
                  />
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <Suggestions topics={topics} />
      <Dialog open={editing !== undefined} onClose={close} title={editing === "new" ? "Thêm chủ đề" : "Sửa chủ đề"}>
        <TopicForm topic={editing === "new" ? undefined : editing} onDone={close} />
      </Dialog>
    </section>
  );
}
