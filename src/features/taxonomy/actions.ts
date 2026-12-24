"use server";

import { runAction, type ActionResult } from "@/lib/action";
import { NotFoundError } from "@/lib/errors";
import { isUuid } from "@/lib/validation";
import * as manage from "./manage";

function checkId(id: unknown): string {
  if (!isUuid(id)) throw new NotFoundError();
  return id;
}

export async function createTopic(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction((userId) => manage.createTopic(userId, input));
}

export async function updateTopic(id: string, input: unknown): Promise<ActionResult> {
  return runAction(async (userId) => manage.updateTopic(userId, checkId(id), input));
}

export async function deleteTopic(id: string): Promise<ActionResult> {
  return runAction(async (userId) => manage.deleteTopic(userId, checkId(id)));
}

export async function createTag(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction((userId) => manage.createTag(userId, input));
}

export async function renameTag(id: string, input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async (userId) => manage.renameTag(userId, checkId(id), input));
}

export async function deleteTag(id: string): Promise<ActionResult> {
  return runAction(async (userId) => manage.deleteTag(userId, checkId(id)));
}
