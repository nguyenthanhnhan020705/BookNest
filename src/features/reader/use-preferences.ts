import { useSyncExternalStore } from "react";

const KEY = "booknest:reader:single";
const CHANGED = "booknest:reader";

function subscribeSingle(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  return () => window.removeEventListener(CHANGED, onChange);
}

function readSingle(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

/** One or two pages, remembered in this browser. */
export function useSinglePage(): [boolean, (single: boolean) => void] {
  const single = useSyncExternalStore(subscribeSingle, readSingle, () => false);
  return [single, (next) => {
    try {
      localStorage.setItem(KEY, next ? "1" : "0");
    } catch {
      // Storage is blocked: the choice cannot be kept.
    }
    window.dispatchEvent(new Event(CHANGED));
  }];
}

const NARROW = "(max-width: 767px)";

function subscribeNarrow(onChange: () => void) {
  const query = window.matchMedia(NARROW);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export const useNarrowScreen = () =>
  useSyncExternalStore(subscribeNarrow, () => window.matchMedia(NARROW).matches, () => false);
