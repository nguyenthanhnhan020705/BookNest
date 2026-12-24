import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { NotFoundError } from "@/lib/errors";
import { requireUser } from "@/lib/session";
import { isUuid } from "@/lib/validation";
import { getBook } from "./service";

/** The book of a page URL, or the 404 page. */
export const loadBook = cache(async (id: string) => {
  const user = await requireUser();
  if (!isUuid(id)) notFound();
  try {
    return { user, book: await getBook(user.id, id) };
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
});
