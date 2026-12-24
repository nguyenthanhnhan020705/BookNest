"use server";

import { runAction } from "@/lib/action";
import { NotFoundError } from "@/lib/errors";
import { isUuid } from "@/lib/validation";
import * as service from "./service";

function checkId(id: string) {
  if (!isUuid(id)) throw new NotFoundError();
}

export async function startUpload(bookId: string, input: { name: string; size: number; pageCount: number }) {
  return runAction(async (userId) => {
    checkId(bookId);
    return service.startUpload(userId, bookId, input);
  });
}

export async function finishUpload(fileId: string) {
  return runAction(async (userId) => {
    checkId(fileId);
    await service.finishUpload(userId, fileId);
  });
}

export async function deleteBookFile(bookId: string) {
  return runAction(async (userId) => {
    checkId(bookId);
    await service.deleteBookFile(userId, bookId);
  });
}
