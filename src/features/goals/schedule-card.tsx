"use client";

import { Bell, CalendarClock } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/display";
import { Field, FormError, Input } from "@/components/ui/form";
import { useSubmit } from "@/components/ui/use-submit";
import { WEEKDAY_LABELS } from "@/lib/labels";
import { askForNotifications, useNotificationState } from "./notifications";
import { saveScheduleAction } from "./schedule-actions";
import type { Schedule } from "./schedule-reminder";
import { scheduleSchema, type ScheduleInput } from "./schedule-schema";

const WEEKDAYS = Object.keys(WEEKDAY_LABELS).map(Number);
const SUGGESTED: ScheduleInput = { readAt: "20:00", weekdays: WEEKDAYS, enabled: true };

function BrowserNotifications() {
  const state = useNotificationState();
  const [asking, setAsking] = useState(false);

  async function ask() {
    setAsking(true);
    try {
      await askForNotifications();
    } finally {
      setAsking(false);
    }
  }

  return (
    <div className="space-y-2 border-t border-line pt-4 text-sm">
      <h3 className="font-semibold">Thông báo trình duyệt</h3>
      <p className="text-muted">Không bắt buộc. Chỉ nhắc khi BookNest đang mở trong trình duyệt.</p>
      {state === "default" && (
        <Button variant="secondary" pending={asking} onClick={ask}><Bell aria-hidden className="size-4" />Bật thông báo trình duyệt</Button>
      )}
      <p role="status">
        {state === "granted" && "Đã bật trên trình duyệt này. Bạn có thể tắt trong cài đặt trang web của trình duyệt."}
        {state === "denied" && "Trình duyệt đang chặn thông báo từ BookNest. Hãy cho phép trong cài đặt trang web của trình duyệt nếu bạn muốn nhận."}
        {state === "unsupported" && "Trình duyệt này không hỗ trợ. Lời nhắc vẫn hiện trong BookNest."}
      </p>
    </div>
  );
}

export function ScheduleCard({ schedule }: { schedule: Schedule | null }) {
  const titleId = useId();
  const weekdaysErrorId = useId();
  const [values, setValues] = useState<ScheduleInput>(() =>
    schedule ? { readAt: schedule.readAt, weekdays: schedule.weekdays, enabled: schedule.enabled } : SUGGESTED);
  const set = (patch: Partial<ScheduleInput>) => setValues((current) => ({ ...current, ...patch }));
  const { submit, pending, error, fieldErrors } = useSubmit(scheduleSchema, saveScheduleAction, { success: "Đã lưu lịch đọc" });

  return (
    <Card aria-labelledby={titleId} className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 id={titleId} className="flex items-center gap-2 text-xl font-semibold">
          <CalendarClock aria-hidden className="size-5 text-accent" />Lịch đọc
        </h2>
        <Badge tone={schedule?.enabled ? "accent" : "neutral"}>
          {schedule ? (schedule.enabled ? "Đang bật" : "Đang tắt") : "Chưa đặt lịch"}
        </Badge>
      </div>
      <p className="text-sm text-muted">
        {schedule
          ? "BookNest nhắc bạn khi đến giờ đọc, và nhắc lại vào hôm sau nếu bạn lỡ một buổi."
          : "Bạn chưa đặt lịch đọc. Chọn giờ và ngày phù hợp rồi lưu để được nhắc khi đến giờ, và nhắc lại vào hôm sau nếu lỡ một buổi."}
      </p>
      <form noValidate className="space-y-4" onSubmit={(event) => { event.preventDefault(); void submit(values, event.currentTarget); }}>
        <label className="flex min-h-11 w-fit items-center gap-3 text-sm font-medium">
          <input
            type="checkbox" className="size-5 shrink-0 accent-accent" checked={values.enabled}
            onChange={(e) => set({ enabled: e.target.checked })}
          />
          Nhắc tôi đọc sách
        </label>
        <Field label="Giờ đọc" required error={fieldErrors.readAt} className="max-w-48">
          {(props) => <Input {...props} type="time" value={values.readAt} onChange={(e) => set({ readAt: e.target.value })} />}
        </Field>
        <fieldset className="min-w-0 space-y-1.5" aria-describedby={fieldErrors.weekdays ? weekdaysErrorId : undefined}>
          <legend className="text-sm font-medium">Ngày đọc<span className="text-danger" title="Bắt buộc"> *</span></legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {WEEKDAYS.map((day) => (
              <label key={day} className="flex min-h-11 items-center gap-2 rounded-lg border border-line-strong px-3 text-sm has-checked:border-accent has-checked:bg-accent-soft">
                <input
                  type="checkbox" className="size-4 shrink-0 accent-accent" checked={values.weekdays.includes(day)}
                  onChange={(e) => set({ weekdays: e.target.checked ? [...values.weekdays, day] : values.weekdays.filter((d) => d !== day) })}
                />
                {WEEKDAY_LABELS[day]}
              </label>
            ))}
          </div>
          {fieldErrors.weekdays && <p id={weekdaysErrorId} className="text-sm text-danger">{fieldErrors.weekdays}</p>}
        </fieldset>
        <FormError>{error}</FormError>
        <Button type="submit" pending={pending}>{pending ? "Đang lưu…" : "Lưu lịch đọc"}</Button>
      </form>
      <BrowserNotifications />
    </Card>
  );
}
