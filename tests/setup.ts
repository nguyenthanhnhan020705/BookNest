import { afterAll, beforeAll } from "vitest";
import { getHandle } from "@/db";

// Every test file gets its own in-memory database.
beforeAll(async () => {
  await getHandle().migrate();
});

afterAll(async () => {
  await getHandle().close();
});
