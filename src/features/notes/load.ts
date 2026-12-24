import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { NotFoundError } from "@/lib/errors";
import { requireUser } from "@/lib/session";
import { getNote } from "./service";

/** The signed-in user's note, or the 404 page. Shared by a page and its metadata. */
export const loadNote = cache(async (id: string) => {
  const user = await requireUser();
  try {
    return { user, note: await getNote(user.id, id) };
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
});
