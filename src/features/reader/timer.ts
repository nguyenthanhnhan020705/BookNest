import { isValidDate } from "@/lib/dates";

/** Reading a long page needs no input, so this much time without any still counts. */
export const IDLE_MS = 300_000;
/** A longer gap between two ticks means that the device slept. */
export const MAX_GAP_MS = 5_000;
/** The longest reading session that can be saved. */
const MAX_MINUTES = 1440;

/** Time measured but not saved yet, with the day and page where it began. */
export type Reading = { ms: number; startedOn: string | null; startPage: number | null };
export const EMPTY: Reading = { ms: 0, startedOn: null, startPage: null };

export type Tick = { from: number; to: number; lastActivity: number; today: string; page: number };

export function addTick(reading: Reading, { from, to, lastActivity, today, page }: Tick): Reading {
  if (to - from > MAX_GAP_MS) return reading;
  const counted = Math.min(to, lastActivity + IDLE_MS) - from;
  if (counted <= 0) return reading;
  // Less than a minute cannot be saved, so on a later day it must not decide the date of new reading.
  const { ms, startedOn, startPage } = reading.startedOn !== today && wholeMinutes(reading.ms) < 1 ? EMPTY : reading;
  return { ms: ms + counted, startedOn: startedOn ?? today, startPage: startPage ?? page };
}

export const wholeMinutes = (ms: number) => Math.min(MAX_MINUTES, Math.floor(ms / 60_000));

/** True when the measured time no longer contains `taken`: another tab saved or dropped it. */
export const isGone = (reading: Reading, taken: Reading) =>
  wholeMinutes(taken.ms) >= 1 && (reading.ms < taken.ms || reading.startedOn !== taken.startedOn);

/** What is left once `taken` is saved or dropped: whole minutes that another tab added meanwhile. */
export function takeOut(reading: Reading, taken: Reading, { today, page }: { today: string; page: number }): Reading {
  if (isGone(reading, taken)) return reading;
  const ms = reading.ms - taken.ms;
  return wholeMinutes(ms) < 1 ? EMPTY : { ms, startedOn: today, startPage: page };
}

/** "12:35", or "1:02:03" from one hour. */
export function formatElapsed(ms: number): string {
  const total = Math.floor(ms / 1000);
  const [hours, minutes, seconds] = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60];
  const two = (value: number) => String(value).padStart(2, "0");
  return hours > 0 ? `${hours}:${two(minutes)}:${two(seconds)}` : `${minutes}:${two(seconds)}`;
}

/** Reads what this browser stored; anything unexpected counts as nothing stored. */
export function parseReading(raw: string | null): Reading {
  try {
    const { ms, startedOn, startPage } = JSON.parse(raw ?? "") as Partial<Reading>;
    const valid = typeof ms === "number" && Number.isFinite(ms) && ms > 0
      && typeof startedOn === "string" && isValidDate(startedOn)
      && typeof startPage === "number" && Number.isInteger(startPage) && startPage >= 1;
    return valid ? { ms, startedOn, startPage } : EMPTY;
  } catch {
    return EMPTY;
  }
}

/** Values that prefill the session form; "" leaves a field for the user to fill in. */
export type SessionDraft = { readOn: string; startPage: number | ""; endPage: number | ""; minutes: number | "" };

export function toDraft(
  reading: Reading, { today, page, totalPages }: { today: string; page: number; totalPages: number | null },
): SessionDraft {
  const start = reading.startPage ?? page;
  const inBook = (value: number) => (totalPages !== null && value > totalPages ? "" : value);
  return {
    readOn: reading.startedOn ?? today,
    startPage: inBook(start),
    endPage: inBook(Math.max(start, page)),
    minutes: wholeMinutes(reading.ms) || "",
  };
}

/** `saved` is the minutes of the sessions recorded on `date`. */
export type MinutesGoal = { target: number; saved: number; date: string };

/** Saved minutes of today plus the time being measured, if it began today. */
export function minutesToday(goal: MinutesGoal, reading: Reading, today: string): number {
  if (goal.date !== today) return reading.startedOn === today ? wholeMinutes(reading.ms) : 0;
  return goal.saved + (reading.startedOn === today ? wholeMinutes(reading.ms) : 0);
}
