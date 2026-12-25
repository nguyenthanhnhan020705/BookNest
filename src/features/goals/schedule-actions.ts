"use server";

import { runAction } from "@/lib/action";
import { getToday } from "@/lib/session";
import type { ScheduleInput } from "./schedule-schema";
import { saveSchedule } from "./schedule-service";

export async function saveScheduleAction(input: ScheduleInput) {
  return runAction(async (userId) => saveSchedule(userId, input, await getToday(userId)));
}
