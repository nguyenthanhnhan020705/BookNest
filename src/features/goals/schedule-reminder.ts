import { addDays, formatDate, weekdayOf } from "@/lib/dates";

export type Schedule = {
  /** "HH:MM" in the user's time zone. */
  readAt: string;
  /** 1 Monday to 7 Sunday */
  weekdays: number[];
  enabled: boolean;
  startsOn: string;
};

/** At least one of `due` and `missedOn` is set. */
export type Reminder = {
  /** Today's reading time has come. */
  due: boolean;
  /** The latest planned day before today, when nothing has been read since. */
  missedOn: string | null;
  /** Today's reading time, or null when today is not a planned day. */
  todayAt: string | null;
};

/** A weekly plan repeats, so its previous day is never further back than this. */
export const LOOKBACK_DAYS = 7;

function previousPlannedDay(schedule: Schedule, today: string): string | null {
  for (let back = 1; back <= LOOKBACK_DAYS; back++) {
    const date = addDays(today, -back);
    if (date < schedule.startsOn) return null;
    if (schedule.weekdays.includes(weekdayOf(date))) return date;
  }
  return null;
}

/** `readDates` needs every day with a reading session in the last `LOOKBACK_DAYS` days. */
export function reminderFor({ schedule, today, now, readDates }: {
  schedule: Schedule; today: string; now: string; readDates: string[];
}): Reminder | null {
  if (!schedule.enabled || readDates.includes(today)) return null;
  const todayAt = today >= schedule.startsOn && schedule.weekdays.includes(weekdayOf(today)) ? schedule.readAt : null;
  const due = todayAt !== null && now >= todayAt;
  const planned = previousPlannedDay(schedule, today);
  const missedOn = planned && !readDates.some((date) => date >= planned && date < today) ? planned : null;
  return due || missedOn ? { due, missedOn, todayAt } : null;
}

/** What is left after the user hid one or both kinds. */
export function withoutHidden(reminder: Reminder | null, hidden: { due: boolean; missed: boolean }): Reminder | null {
  if (!reminder) return null;
  const due = reminder.due && !hidden.due;
  const missedOn = hidden.missed ? null : reminder.missedOn;
  return due || missedOn ? { ...reminder, due, missedOn } : null;
}

export function reminderText({ due, missedOn, todayAt }: Reminder, today: string): { title: string; body: string } {
  const missedDay = missedOn && (missedOn === addDays(today, -1) ? "Hôm qua" : `Ngày ${formatDate(missedOn)}`);
  if (due) {
    return {
      title: "Đến giờ đọc sách rồi",
      body: `Bạn đã hẹn đọc lúc ${todayAt}. ${missedDay
        ? `${missedDay} bạn lỡ buổi đọc, hôm nay đọc vài trang để nối lại nhịp nhé.`
        : "Vài trang thôi cũng tốt."}`,
    };
  }
  return {
    title: `${missedDay} bạn lỡ buổi đọc`,
    body: `Không sao cả, hôm nay đọc vài trang để nối lại nhịp nhé.${todayAt ? ` Giờ hẹn hôm nay là ${todayAt}.` : ""}`,
  };
}
