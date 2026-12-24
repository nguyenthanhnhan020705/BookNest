import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { NotFoundError } from "@/lib/errors";
import { getJournal } from "./service";

/** For pages: a missing, malformed or foreign id shows the not-found page. */
export const loadJournal = cache(async (userId: string, id: string) => {
  try {
    return await getJournal(userId, id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
});
