import { randomUUID } from "node:crypto";
import { db } from "@/db";
import { user } from "@/db/schema";

/** Inserts an account and returns its id. */
export async function createUser(name = "Người đọc"): Promise<string> {
  const id = randomUUID();
  await db.insert(user).values({ id, name, email: `${id}@example.com` });
  return id;
}
