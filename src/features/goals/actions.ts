"use server";

import { runAction } from "@/lib/action";
import { NotFoundError } from "@/lib/errors";
import { getToday } from "@/lib/session";
import { isUuid } from "@/lib/validation";
import type { GoalInput } from "./schema";
import * as service from "./service";

function assertId(id: unknown): asserts id is string {
  if (!isUuid(id)) throw new NotFoundError("Không tìm thấy mục tiêu này.");
}

export async function createGoalAction(input: GoalInput) {
  return runAction((userId) => service.createGoal(userId, input));
}

export async function updateGoalAction(id: string, input: GoalInput) {
  return runAction(async (userId) => {
    assertId(id);
    await service.updateGoal(userId, id, input);
  });
}

async function setStatus(id: string, status: "active" | "paused" | "ended") {
  return runAction(async (userId) => {
    assertId(id);
    await service.setGoalStatus(userId, id, status, await getToday(userId));
  });
}

export async function pauseGoalAction(id: string) {
  return setStatus(id, "paused");
}

export async function resumeGoalAction(id: string) {
  return setStatus(id, "active");
}

export async function endGoalAction(id: string) {
  return setStatus(id, "ended");
}

export async function deleteGoalAction(id: string) {
  return runAction(async (userId) => {
    assertId(id);
    await service.deleteGoal(userId, id);
  });
}
