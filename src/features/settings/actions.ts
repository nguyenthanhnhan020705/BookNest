"use server";

import { runAction } from "@/lib/action";
import { setLibraryView, updateProfile, updateSettings } from "./service";

export async function updateProfileAction(input: unknown) {
  return runAction((userId) => updateProfile(userId, input));
}

export async function saveLibraryViewAction(view: string) {
  return runAction((userId) => setLibraryView(userId, view));
}

export async function updateSettingsAction(input: unknown) {
  return runAction((userId) => updateSettings(userId, input));
}
