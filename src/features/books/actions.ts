"use server";

import { after } from "next/server";
import type { z } from "zod";
import { purgeDeletedFiles } from "@/features/reader/file-deletions";
import { runAction } from "@/lib/action";
import { NotFoundError, UserError } from "@/lib/errors";
import { getToday } from "@/lib/session";
import { isUuid } from "@/lib/validation";
import * as covers from "./cover";
import { MAX_COVER_BYTES, type bookSchema } from "./schema";
import * as service from "./service";

type BookInput = z.input<typeof bookSchema>;

function checkId(id: string) {
  if (!isUuid(id)) throw new NotFoundError();
}

export async function createBook(input: BookInput) {
  return runAction(async (userId) => service.createBook(userId, input, await getToday(userId)));
}

export async function updateBook(id: string, input: BookInput) {
  return runAction(async (userId) => {
    checkId(id);
    return service.updateBook(userId, id, input, await getToday(userId));
  });
}

export async function setBookStatus(id: string, status: string) {
  return runAction(async (userId) => {
    checkId(id);
    await service.setBookStatus(userId, id, status, await getToday(userId));
  });
}

export async function startReading(id: string) {
  return runAction(async (userId) => {
    checkId(id);
    await service.startReading(userId, id, await getToday(userId));
  });
}

export async function setBookRating(id: string, rating: number | null) {
  return runAction(async (userId) => {
    checkId(id);
    await service.setBookRating(userId, id, rating);
  });
}

export async function deleteBook(id: string) {
  return runAction(async (userId) => {
    checkId(id);
    await service.deleteBook(userId, id);
    after(purgeDeletedFiles);
  });
}

async function readCover(form: FormData): Promise<Buffer> {
  const file = form.get("cover");
  if (!(file instanceof File)) throw new UserError("Vui lòng chọn ảnh bìa.");
  if (file.size > MAX_COVER_BYTES) throw new UserError("Ảnh bìa tối đa 4 MB.");
  return Buffer.from(await file.arrayBuffer());
}

export async function uploadCover(id: string, form: FormData) {
  return runAction(async (userId) => {
    checkId(id);
    await covers.saveCover(userId, id, await readCover(form));
  });
}

/** For the cover taken from a PDF. */
export async function setDefaultCover(id: string, form: FormData) {
  return runAction(async (userId) => {
    checkId(id);
    await covers.saveCover(userId, id, await readCover(form), { onlyIfMissing: true });
  });
}

export async function removeCover(id: string) {
  return runAction(async (userId) => {
    checkId(id);
    await covers.removeCover(userId, id);
  });
}
