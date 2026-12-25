"use client";

import { BellRing, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { timeIn, todayIn } from "@/lib/dates";
import { notifyOnce, useNotificationState } from "./notifications";
import { readMark, subscribeMarks, writeMark } from "./reminder-store";
import { reminderFor, reminderText, withoutHidden, type Schedule } from "./schedule-reminder";

const MINUTE_MS = 60_000;

/** Runs at the start of every minute, and when the tab is shown again after its timers were slowed down. */
function subscribeClock(onChange: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  const plan = () => {
    timer = setTimeout(() => { onChange(); plan(); }, MINUTE_MS - (Date.now() % MINUTE_MS));
  };
  plan();
  document.addEventListener("visibilitychange", onChange);
  window.addEventListener("pageshow", onChange);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onChange);
    window.removeEventListener("pageshow", onChange);
  };
}

/** "YYYY-MM-DD HH:MM" for the user, or null on the server, whose clock may differ from the browser's. */
function useClock(timezone: string): string | null {
  return useSyncExternalStore(subscribeClock, () => {
    const now = new Date();
    return `${todayIn(timezone, now)} ${timeIn(timezone, now)}`;
  }, () => null);
}

const useMark = (key: string) => useSyncExternalStore(subscribeMarks, () => readMark(key), () => null);

export function ReadingReminder({ userId, timezone, readHref, schedule, readDates }: {
  userId: string; timezone: string; /** Where "Đọc sách" goes. */ readHref: string; schedule: Schedule; readDates: string[];
}) {
  const router = useRouter();
  const clock = useClock(timezone);
  const [today, now] = clock ? (clock.split(" ") as [string, string]) : [null, null];
  /** Hiding or announcing one time does not silence another time chosen later that day. */
  const appointment = `${today} ${schedule.readAt}`;
  const keys = useMemo(() => ({ due: `${userId}:due`, missed: `${userId}:missed`, notified: `${userId}:notified` }), [userId]);
  const hidden = { due: useMark(keys.due) === appointment, missed: useMark(keys.missed) === today };
  const permission = useNotificationState();

  const reminder = today ? withoutHidden(reminderFor({ schedule, today, now, readDates }), hidden) : null;
  const text = reminder && today ? reminderText(reminder, today) : null;
  const visible = reminder !== null;
  const due = reminder?.due ?? false;
  const readToday = today !== null && readDates.includes(today);
  const { title, body } = text ?? {};

  useEffect(() => {
    // Another tab may not know about today's reading yet; this keeps it from notifying.
    if (readToday) writeMark(keys.notified, appointment);
    else if (due && title && body && permission === "granted") void notifyOnce(keys.notified, appointment, title, body);
  }, [readToday, due, title, body, permission, keys, appointment]);

  // Reading may have been recorded elsewhere, so ask the server again on a new day...
  const lastDay = useRef(today);
  useEffect(() => {
    if (lastDay.current && lastDay.current !== today) router.refresh();
    lastDay.current = today;
  }, [today, router]);

  // ...and when the user comes back to a tab that shows a reminder.
  useEffect(() => {
    if (!visible) return;
    const onVisibility = () => { if (document.visibilityState === "visible") router.refresh(); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [visible, router]);

  function hide() {
    if (!reminder || !today) return;
    if (reminder.due) writeMark(keys.due, appointment);
    if (reminder.missedOn) writeMark(keys.missed, today);
  }

  // The status element stays in the page, so screen readers announce a reminder that appears later.
  return (
    <div role="status" aria-label="Nhắc đọc sách" className="mx-auto max-w-6xl px-4 sm:px-6">
      {text && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-accent-soft p-4">
          <BellRing aria-hidden className="size-5 shrink-0 text-accent" />
          <div className="min-w-0 flex-1 basis-48">
            <p className="font-semibold">{text.title}</p>
            <p className="text-sm">{text.body}</p>
          </div>
          <div className="flex gap-2">
            <ButtonLink href={readHref} size="sm">Đọc sách</ButtonLink>
            <Button size="sm" variant="ghost" aria-label="Ẩn nhắc nhở" onClick={hide}><X aria-hidden className="size-4" />Ẩn</Button>
          </div>
        </div>
      )}
    </div>
  );
}
