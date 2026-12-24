"use server";

import type { z } from "zod";
import { runAction } from "@/lib/action";
import { NotFoundError } from "@/lib/errors";
import { getToday } from "@/lib/session";
import { isUuid } from "@/lib/validation";
import type { sessionSchema } from "./schema";
import * as service from "./service";

type SessionInput = z.input<typeof sessionSchema>;

export async function createSession(input: SessionInput) {
  return runAction(async (userId) => service.createSession(userId, input, await getToday(userId)));
}

export async function updateSession(id: string, input: SessionInput) {
  return runAction(async (userId) => {
    if (!isUuid(id)) throw new NotFoundError();
    return service.updateSession(userId, id, input, await getToday(userId));
  });
}

export async function deleteSession(id: string) {
  return runAction(async (userId) => {
    if (!isUuid(id)) throw new NotFoundError();
    await service.deleteSession(userId, id);
  });
}
