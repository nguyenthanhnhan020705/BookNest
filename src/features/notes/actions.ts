"use server";

import { runAction } from "@/lib/action";
import { NotFoundError } from "@/lib/errors";
import { isUuid } from "@/lib/validation";
import type { NoteInput } from "./schema";
import * as service from "./service";

function checkId(id: unknown): asserts id is string {
  if (!isUuid(id)) throw new NotFoundError();
}

export async function createNoteAction(input: NoteInput) {
  return runAction((userId) => service.createNote(userId, input));
}

export async function updateNoteAction(id: string, input: NoteInput) {
  return runAction((userId) => {
    checkId(id);
    return service.updateNote(userId, id, input);
  });
}

export async function deleteNoteAction(id: string) {
  return runAction((userId) => {
    checkId(id);
    return service.deleteNote(userId, id);
  });
}

export async function setFavoriteAction(id: string, value: boolean) {
  return runAction((userId) => {
    checkId(id);
    return service.setNoteFlag(userId, id, "isFavorite", value === true);
  });
}

export async function setPinnedAction(id: string, value: boolean) {
  return runAction((userId) => {
    checkId(id);
    return service.setNoteFlag(userId, id, "isPinned", value === true);
  });
}
