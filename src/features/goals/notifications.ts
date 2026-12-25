import { useSyncExternalStore } from "react";
import { readMark, writeMark } from "./reminder-store";

export type NotificationState = "unsupported" | NotificationPermission;

const CHANGED = "booknest:notifications";
/** Long enough for other tabs to see the mark once they get the lock. */
const LOCK_MS = 1000;

function readState(): NotificationState {
  // Browsers on Android only show notifications sent by a service worker.
  if (!("Notification" in window) || !window.isSecureContext || /Android/i.test(navigator.userAgent)) return "unsupported";
  return Notification.permission;
}

function subscribe(onChange: () => void) {
  // The permission can be changed in the browser's own settings, outside the page.
  window.addEventListener("focus", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("focus", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

/** Null until the page runs in the browser. */
export const useNotificationState = () => useSyncExternalStore<NotificationState | null>(subscribe, readState, () => null);

/** Call only from a click: browsers block requests the user did not start. */
export async function askForNotifications(): Promise<void> {
  try {
    await Notification.requestPermission();
  } finally {
    window.dispatchEvent(new Event(CHANGED));
  }
}

function show(title: string, body: string, tag: string) {
  try {
    const notification = new Notification(title, { body, tag, lang: "vi" });
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
  } catch {
    // The browser refused; the reminder inside the page is still there.
  }
}

/** Shows one notification per `mark`, no matter how many tabs are open. */
export async function notifyOnce(key: string, mark: string, title: string, body: string): Promise<void> {
  const showIfFirst = () => {
    if (readMark(key) === mark) return false;
    writeMark(key, mark);
    show(title, body, `booknest:${key}`);
    return true;
  };
  try {
    await navigator.locks.request(`booknest:${key}`, async () => {
      if (showIfFirst()) await new Promise((resolve) => setTimeout(resolve, LOCK_MS));
    });
  } catch {
    // No locks in this browser: the mark and the shared tag still prevent repeats.
    showIfFirst();
  }
}
