import type { Pool } from "pg";
import { expect, it, vi } from "vitest";
import { drizzleOnPool } from "@/db/pool";

it("gives the connection back when BEGIN fails", async () => {
  const client = { query: vi.fn().mockRejectedValue(new Error("connection closed")), release: vi.fn() };
  const db = drizzleOnPool({ connect: async () => client } as unknown as Pool);
  const run = vi.fn();
  await expect(db.transaction(run)).rejects.toThrow();
  expect(run).not.toHaveBeenCalled();
  expect(client.release).toHaveBeenCalledTimes(1);
});
