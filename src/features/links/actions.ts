"use server";

import { runAction } from "@/lib/action";
import { NotFoundError } from "@/lib/errors";
import { requireUser } from "@/lib/session";
import { isUuid } from "@/lib/validation";
import type { LinkInput, LinkReasonInput } from "./schema";
import * as service from "./service";

function checkId(id: unknown): asserts id is string {
  if (!isUuid(id)) throw new NotFoundError("Không tìm thấy liên kết này.");
}

export async function createLinkAction(input: LinkInput) {
  return runAction((userId) => service.createLink(userId, input));
}

export async function updateLinkReasonAction(id: string, input: LinkReasonInput) {
  return runAction((userId) => {
    checkId(id);
    return service.updateLinkReason(userId, id, input);
  });
}

export async function deleteLinkAction(id: string) {
  return runAction((userId) => {
    checkId(id);
    return service.deleteLink(userId, id);
  });
}

/** Read-only, so it skips `runAction`, which would refresh the whole page on every keystroke. */
export async function searchLinkCandidatesAction(noteId: string, query: string): Promise<service.NoteRef[]> {
  const user = await requireUser();
  if (!isUuid(noteId) || typeof query !== "string") return [];
  return service.searchLinkCandidates(user.id, noteId, query.slice(0, 200));
}
