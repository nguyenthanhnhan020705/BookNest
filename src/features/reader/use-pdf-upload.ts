"use client";

import { useState } from "react";
import { useToast } from "@/components/ui/toast";
import { moveReadingTime } from "./use-reading-timer";
import { readPdf, sendPdf, uploadMessage } from "./upload";

/** Checks and stores the PDF of one book. `percent` is null when nothing is being sent. */
export function usePdfUpload(bookId: string, success: string, replacedFileId?: string) {
  const [percent, setPercent] = useState<number | null>(null);
  const [error, setError] = useState<string>();
  const toast = useToast();

  async function upload(picked: File) {
    setError(undefined);
    setPercent(0);
    try {
      const fileId = await sendPdf(bookId, await readPdf(picked), setPercent);
      if (replacedFileId) moveReadingTime(replacedFileId, fileId);
      toast(success);
    } catch (failure) {
      setError(uploadMessage(failure));
    } finally {
      setPercent(null);
    }
  }

  return { upload, percent, error };
}
