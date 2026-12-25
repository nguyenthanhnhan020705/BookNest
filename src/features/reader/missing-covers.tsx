"use client";

import { useEffect } from "react";
import type { BookFile } from "./service";
import { coverFromStoredPdf } from "./upload";

/** Once per visit, so that a page that cannot be drawn is not tried again and again. */
const attempted = new Set<string>();

/** Gives books that have a PDF but no cover one from its first page. The page refreshes as covers are saved. */
export function MissingCovers({ files }: { files: BookFile[] }) {
  useEffect(() => {
    const waiting = files.filter((file) => !attempted.has(file.id));
    for (const file of waiting) attempted.add(file.id);
    void (async () => {
      // One at a time: each needs part of the file and some memory.
      for (const file of waiting) await coverFromStoredPdf(file);
    })();
  }, [files]);
  return null;
}
