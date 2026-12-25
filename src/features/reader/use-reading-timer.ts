import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { todayIn } from "@/lib/dates";
import { addTick, EMPTY, parseReading, takeOut, type Reading } from "./timer";

const KEY = "booknest:reader:time:";
const CHANGED = "booknest:reader:time";
const TICK_MS = 1000;
const ACTIVITY = ["pointerdown", "pointermove", "wheel", "touchmove", "keydown"] as const;

/** Holds the time only while the browser refuses to store it. */
const memory = new Map<string, string>();

function readRaw(fileId: string): string | null {
  const kept = memory.get(fileId);
  if (kept !== undefined) return kept;
  try {
    return localStorage.getItem(KEY + fileId);
  } catch {
    return null;
  }
}

function write(fileId: string, reading: Reading) {
  const raw = JSON.stringify(reading);
  try {
    if (reading.ms > 0) localStorage.setItem(KEY + fileId, raw);
    else localStorage.removeItem(KEY + fileId);
    memory.delete(fileId);
  } catch {
    memory.set(fileId, raw);
  }
  window.dispatchEvent(new Event(CHANGED));
}

/** Reading time that is not saved yet follows the book when its file is replaced. */
export function moveReadingTime(fromFileId: string, toFileId: string) {
  const reading = parseReading(readRaw(fromFileId));
  if (reading.ms === 0) return;
  write(toFileId, reading);
  write(fromFileId, EMPTY);
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/**
 * Measures reading time while `enabled`, the tab is shown and the reader is in use.
 * The time stays in this browser, per file, until it is taken out; nothing is sent to the server.
 */
export function useReadingTimer({ fileId, timezone, page, enabled }: {
  fileId: string; timezone: string; page: number; enabled: boolean;
}) {
  const [paused, setPaused] = useState(false);
  const raw = useSyncExternalStore(subscribe, () => readRaw(fileId), () => null);
  const reading = useMemo(() => parseReading(raw), [raw]);
  const running = enabled && !paused;

  useEffect(() => {
    if (!running) return;
    let from = Date.now();
    let lastActivity = from;
    let shown = document.visibilityState === "visible";

    function step() {
      const to = Date.now();
      // Read again each time: the same book may be open in another tab.
      const before = parseReading(readRaw(fileId));
      const after = shown ? addTick(before, { from, to, lastActivity, today: todayIn(timezone, new Date(from)), page }) : before;
      from = to;
      if (after !== before) write(fileId, after);
    }
    const onActivity = () => { lastActivity = Date.now(); };
    function onVisibility() {
      step();
      shown = document.visibilityState === "visible";
      if (shown) onActivity();
    }

    const timer = setInterval(step, TICK_MS);
    for (const name of ACTIVITY) window.addEventListener(name, onActivity, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", step);
    return () => {
      step();
      clearInterval(timer);
      for (const name of ACTIVITY) window.removeEventListener(name, onActivity);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", step);
    };
  }, [running, fileId, timezone, page]);

  /** Removes time that was saved or dropped. */
  const take = useCallback((taken: Reading) => {
    write(fileId, takeOut(parseReading(readRaw(fileId)), taken, { today: todayIn(timezone), page }));
  }, [fileId, timezone, page]);
  return { reading, paused, setPaused, take };
}
