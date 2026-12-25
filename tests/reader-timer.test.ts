import { describe, expect, it } from "vitest";
import {
  addTick, EMPTY, formatElapsed, isGone, minutesToday, parseReading, takeOut, toDraft, wholeMinutes,
} from "@/features/reader/timer";

const D = "2026-03-11";
const tick = (from: number, to: number, lastActivity = from) => ({ from, to, lastActivity, today: D, page: 4 });
const begun = { ms: 61_000, startedOn: "2026-03-10", startPage: 2 };
const read = { ms: 770_000, startedOn: "2026-03-10", startPage: 5 };

describe("reading time", () => {
  it("counts the time and remembers where it began", () => {
    expect(addTick(EMPTY, tick(0, 1000))).toEqual({ ms: 1000, startedOn: D, startPage: 4 });
    expect(addTick(begun, tick(0, 1000))).toEqual({ ...begun, ms: 62_000 });
  });

  it("counts up to five idle minutes and nothing after", () => {
    expect(addTick(begun, tick(299_500, 300_500, 0)).ms).toBe(61_500);
    expect(addTick(begun, tick(300_500, 301_500, 0))).toEqual(begun);
  });

  it("does not let a few seconds of an earlier day claim today's reading", () => {
    expect(addTick({ ...begun, ms: 59_000 }, tick(0, 1000))).toEqual({ ms: 1000, startedOn: D, startPage: 4 });
    expect(addTick({ ...begun, ms: 59_000, startedOn: D }, tick(0, 1000))).toEqual({ ms: 60_000, startedOn: D, startPage: 2 });
  });

  it("takes out only the time that was saved", () => {
    const at = { today: D, page: 9 };
    expect(takeOut(read, read, at)).toEqual(EMPTY);
    expect(takeOut({ ...read, ms: 770_900 }, read, at)).toEqual(EMPTY);
    // Another tab went on reading for 20 minutes.
    expect(takeOut({ ...read, ms: 1_970_000 }, read, at)).toEqual({ ms: 1_200_000, startedOn: D, startPage: 9 });
    // Another tab already saved it and started again.
    const restarted = { ms: 5000, startedOn: D, startPage: 7 };
    expect(takeOut(restarted, read, at)).toEqual(restarted);
  });

  it("does not report a clock stopped in its first seconds as saved elsewhere", () => {
    const justBegun = { ms: 400, startedOn: D, startPage: 4 };
    expect(isGone(justBegun, EMPTY)).toBe(false);
    expect(takeOut(justBegun, EMPTY, { today: D, page: 4 })).toEqual(EMPTY);
    // The last tick dropped a few seconds of an earlier day.
    expect(isGone(justBegun, { ...begun, ms: 59_000 })).toBe(false);
    expect(isGone(justBegun, read)).toBe(true);
  });

  it("ignores sleep and a clock that went back", () => {
    expect(addTick(begun, tick(0, 3_600_000, 3_600_000))).toEqual(begun);
    expect(addTick(begun, tick(1000, 0))).toEqual(begun);
  });

  it("rounds minutes down and formats the clock", () => {
    expect([59_999, 60_000, 770_000, 90_000_000].map(wholeMinutes)).toEqual([0, 1, 12, 1440]);
    expect([0, 755_000, 3_723_000].map(formatElapsed)).toEqual(["0:00", "12:35", "1:02:03"]);
  });

  it("reads stored time and drops damaged values", () => {
    expect(parseReading(JSON.stringify(begun))).toEqual(begun);
    const damaged = [
      null, "x", "{}", "null", JSON.stringify({ ...begun, ms: -1 }), JSON.stringify({ ...begun, startedOn: "2026-02-30" }),
      JSON.stringify({ ...begun, startPage: 0 }), JSON.stringify({ ...begun, ms: Number.NaN }),
    ];
    for (const raw of damaged) expect(parseReading(raw), String(raw)).toEqual(EMPTY);
  });
});

describe("session draft", () => {
  it("uses the first day and page, and whole minutes", () => {
    expect(toDraft(read, { today: D, page: 9, totalPages: 200 }))
      .toEqual({ readOn: "2026-03-10", startPage: 5, endPage: 9, minutes: 12 });
    expect(toDraft(EMPTY, { today: D, page: 9, totalPages: null }))
      .toEqual({ readOn: D, startPage: 9, endPage: 9, minutes: "" });
  });

  it("never ends before it starts, and leaves out pages the book does not have", () => {
    expect(toDraft(read, { today: D, page: 2, totalPages: null }).endPage).toBe(5);
    expect(toDraft(read, { today: D, page: 9, totalPages: 7 })).toMatchObject({ startPage: 5, endPage: "" });
    expect(toDraft(read, { today: D, page: 9, totalPages: 3 })).toMatchObject({ startPage: "", endPage: "" });
  });
});

describe("minutes goal", () => {
  const goal = { target: 30, saved: 10, date: D };
  it("adds only the time that began today", () => {
    expect(minutesToday(goal, { ...read, startedOn: D }, D)).toBe(22);
    expect(minutesToday(goal, read, D)).toBe(10);
  });
  it("starts a new day from zero", () => {
    expect(minutesToday(goal, { ...read, startedOn: D }, "2026-03-12")).toBe(0);
  });
});
