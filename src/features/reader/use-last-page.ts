import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";

const DELAY_MS = 800;

/** Saves the page shortly after the last turn, and when the reader is closed. */
export function useLastPage(fileId: string): (page: number) => void {
  const router = useRouter();
  const unsaved = useRef<number | null>(null);
  const changed = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const save = useCallback(async () => {
    clearTimeout(timer.current);
    const page = unsaved.current;
    if (page === null) return;
    unsaved.current = null;
    try {
      const response = await fetch(`/api/book-files/${fileId}`, {
        method: "PATCH", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lastPage: page }),
      });
      if (!response.ok) throw new Error(`Saving the page failed: ${response.status}`);
    } catch {
      // Reading goes on; the page is sent again with the next turn or on closing.
      unsaved.current ??= page;
    }
  }, [fileId]);

  useEffect(() => {
    const onHide = () => { void save(); };
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      // Other pages, and the reader itself on "back", show the page the server knows.
      if (changed.current) void save().then(() => router.refresh());
    };
  }, [save, router]);

  return useCallback((page: number) => {
    unsaved.current = page;
    changed.current = true;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { void save(); }, DELAY_MS);
  }, [save]);
}
