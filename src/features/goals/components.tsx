"use client";

import { Pause, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Field, FormError, Input, Select } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { useSubmit } from "@/components/ui/use-submit";
import { GOAL_TYPE_LABELS, GOAL_UNITS, toOptions, type GoalStatus, type GoalType } from "@/lib/labels";
import { startOfMonth, startOfYear } from "@/lib/dates";
import type { ActionResult } from "@/lib/result";
import {
  createGoalAction, deleteGoalAction, endGoalAction, pauseGoalAction, resumeGoalAction, updateGoalAction,
} from "./actions";
import { goalSchema } from "./schema";

export type GoalFormValues = { type: GoalType; target: string; startsOn: string; endsOn: string };

/** Yearly and monthly goals start with the period, so books already finished in it count. */
function periodStart(type: GoalType, today: string): string {
  if (type === "books_per_year") return startOfYear(today);
  return type.endsWith("_per_month") ? startOfMonth(today) : today;
}

function GoalForm({ id, today, initial, onDone }: { id?: string; today?: string; initial: GoalFormValues; onDone: () => void }) {
  const [values, setValues] = useState(initial);
  /** Set for a new goal until the user picks a start date. */
  const [autoStart, setAutoStart] = useState(today);
  const set = (patch: Partial<GoalFormValues>) => setValues((current) => ({ ...current, ...patch }));
  const { submit, pending, error, fieldErrors } = useSubmit(
    goalSchema,
    async (input): Promise<ActionResult<unknown>> => (id ? updateGoalAction(id, input) : createGoalAction(input)),
    { success: id ? "Đã cập nhật mục tiêu" : "Đã tạo mục tiêu", onSuccess: onDone },
  );
  return (
    <form noValidate className="space-y-4" onSubmit={(event) => { event.preventDefault(); void submit(values, event.currentTarget); }}>
      <Field label="Loại mục tiêu" required error={fieldErrors.type}>
        {(props) => (
          <Select
            {...props} value={values.type} options={toOptions(GOAL_TYPE_LABELS)}
            onChange={(e) => {
              const type = e.target.value as GoalType;
              set(autoStart ? { type, startsOn: periodStart(type, autoStart) } : { type });
            }}
          />
        )}
      </Field>
      <Field label={`Mục tiêu (${GOAL_UNITS[values.type]})`} required error={fieldErrors.target}>
        {(props) => (
          <Input {...props} name="target" data-autofocus type="number" inputMode="numeric" min={1} step={1} value={values.target} onChange={(e) => set({ target: e.target.value })} />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Ngày bắt đầu" required error={fieldErrors.startsOn}>
          {(props) => <Input {...props} name="startsOn" type="date" value={values.startsOn} onChange={(e) => { setAutoStart(undefined); set({ startsOn: e.target.value }); }} />}
        </Field>
        <Field label="Ngày kết thúc" error={fieldErrors.endsOn} hint="Để trống nếu không giới hạn">
          {(props) => <Input {...props} name="endsOn" type="date" value={values.endsOn} onChange={(e) => set({ endsOn: e.target.value })} />}
        </Field>
      </div>
      <FormError>{error}</FormError>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onDone} disabled={pending}>Hủy</Button>
        <Button type="submit" pending={pending}>{pending ? "Đang lưu…" : "Lưu mục tiêu"}</Button>
      </div>
    </form>
  );
}

export function NewGoalButton({ initial, today }: { initial: Omit<GoalFormValues, "startsOn">; today: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}><Plus aria-hidden className="size-4" />Tạo mục tiêu</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Tạo mục tiêu đọc">
        <GoalForm today={today} initial={{ ...initial, startsOn: periodStart(initial.type, today) }} onDone={() => setOpen(false)} />
      </Dialog>
    </>
  );
}

export function GoalActions({ id, status, expired, values }: {
  id: string; status: GoalStatus; expired: boolean; values: GoalFormValues;
}) {
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(false);
  const toast = useToast();
  const name = GOAL_TYPE_LABELS[values.type];

  async function toggle() {
    setPending(true);
    try {
      const result = await (status === "paused" ? resumeGoalAction(id) : pauseGoalAction(id));
      if (result.ok) toast(status === "paused" ? "Đã tiếp tục mục tiêu" : "Đã tạm dừng mục tiêu");
      else toast(result.error, "error");
    } catch {
      toast("Không kết nối được máy chủ. Vui lòng thử lại.", "error");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-wrap gap-1">
      {status !== "ended" && !expired && (
        <Button size="sm" variant="ghost" pending={pending} onClick={toggle}>
          {status === "paused" ? <><Play aria-hidden className="size-4" />Tiếp tục</> : <><Pause aria-hidden className="size-4" />Tạm dừng</>}
        </Button>
      )}
      {status !== "ended" && (
        <>
          <Button size="sm" variant="ghost" onClick={() => setEditing(true)}><Pencil aria-hidden className="size-4" />Sửa</Button>
          <Dialog open={editing} onClose={() => setEditing(false)} title="Sửa mục tiêu">
            <GoalForm id={id} initial={values} onDone={() => setEditing(false)} />
          </Dialog>
        </>
      )}
      {status !== "ended" && !expired && (
        <ConfirmDialog
          trigger={(open) => <Button size="sm" variant="ghost" onClick={open}>Kết thúc</Button>}
          title="Kết thúc mục tiêu?" confirmLabel="Kết thúc" successMessage="Đã kết thúc mục tiêu"
          description={`“${name}” sẽ dừng tính từ hôm nay và không thể tiếp tục lại. Kết quả vẫn được giữ.`}
          onConfirm={() => endGoalAction(id)}
        />
      )}
      <ConfirmDialog
        trigger={(open) => (
          <Button size="sm" variant="ghost" className="text-danger!" onClick={open}><Trash2 aria-hidden className="size-4" />Xóa</Button>
        )}
        title="Xóa mục tiêu?" successMessage="Đã xóa mục tiêu"
        description={`“${name}” và lịch sử đạt mục tiêu sẽ bị xóa. Sách và phiên đọc không bị ảnh hưởng.`}
        onConfirm={() => deleteGoalAction(id)}
      />
    </div>
  );
}
