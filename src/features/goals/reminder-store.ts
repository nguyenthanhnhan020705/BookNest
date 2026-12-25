const PREFIX = "booknest:reminder:";
const CHANGED = "booknest:reminder";

/** Holds values only while the browser refuses to store them. */
const memory = new Map<string, string>();

export function readMark(key: string): string | null {
  const kept = memory.get(key);
  if (kept !== undefined) return kept;
  try {
    return localStorage.getItem(PREFIX + key);
  } catch {
    return null;
  }
}

export function writeMark(key: string, value: string) {
  if (readMark(key) === value) return;
  try {
    localStorage.setItem(PREFIX + key, value);
    memory.delete(key);
  } catch {
    memory.set(key, value);
  }
  window.dispatchEvent(new Event(CHANGED));
}

/** Also reports changes made in other tabs. */
export function subscribeMarks(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}
