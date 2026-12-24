"use server";

import { runAction, type ActionResult } from "@/lib/action";
import { NotFoundError } from "@/lib/errors";
import { isUuid } from "@/lib/validation";
import * as service from "./service";

function checkId(id: unknown): string {
  if (!isUuid(id)) throw new NotFoundError();
  return id;
}

export async function createHighlight(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction((userId) => service.createHighlight(userId, input));
}

export async function updateHighlight(id: string, input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async (userId) => service.updateHighlight(userId, checkId(id), input));
}

export async function setHighlightFavorite(id: string, next: boolean): Promise<ActionResult> {
  return runAction(async (userId) => service.setHighlightFavorite(userId, checkId(id), next === true));
}

export async function deleteHighlight(id: string): Promise<ActionResult> {
  return runAction(async (userId) => service.deleteHighlight(userId, checkId(id)));
}
