"use client";

import { CircleAlert, CircleCheck } from "lucide-react";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

type Tone = "success" | "error";
type Toast = { id: number; message: string; tone: Tone };

const ToastContext = createContext<(message: string, tone?: Tone) => void>(() => {});

/** `const toast = useToast(); toast("Đã lưu"); toast("Chưa lưu được", "error")` */
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);
  const show = useCallback((message: string, tone: Tone = "success") => {
    const id = nextId.current++;
    setToasts((list) => [...list, { id, message, tone }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 5000);
  }, []);
  return (
    <ToastContext value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-center gap-2 sm:items-end">
        {toasts.map(({ id, message, tone }) => {
          const Icon = tone === "error" ? CircleAlert : CircleCheck;
          return (
            <div key={id} className="flex max-w-sm items-center gap-2 rounded-lg bg-ink px-4 py-3 text-sm text-paper shadow-lg">
              <Icon aria-hidden className="size-5 shrink-0" />{message}
            </div>
          );
        })}
      </div>
    </ToastContext>
  );
}
