"use server";

import { runAction } from "@/lib/action";
import { NotFoundError } from "@/lib/errors";
import { isUuid } from "@/lib/validation";
import type { JournalInput } from "./schema";
import * as service from "./service";

function assertId(id: unknown): asserts id is string {
  if (!isUuid(id)) throw new NotFoundError("Không tìm thấy mục nhật ký này.");
}

export async function createJournalAction(input: JournalInput) {
  return runAction((userId) => service.createJournal(userId, input));
}

export async function updateJournalAction(id: string, input: JournalInput) {
  return runAction(async (userId) => {
    assertId(id);
    return service.updateJournal(userId, id, input);
  });
}

export async function deleteJournalAction(id: string) {
  return runAction(async (userId) => {
    assertId(id);
    await service.deleteJournal(userId, id);
  });
}
