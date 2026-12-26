import { drizzle } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";
import * as schema from "./schema";

/**
 * Drizzle on a pool, except that a transaction always gives its connection back. Drizzle's own version keeps it
 * for ever when BEGIN fails, for example on a connection that the server has just closed.
 */
export function drizzleOnPool(pool: Pool) {
  const db = drizzle(pool, { schema });
  db.transaction = async (run, config) => {
    const client = await pool.connect();
    try {
      return await drizzle(client, { schema }).transaction(run, config);
    } finally {
      client.release();
    }
  };
  return db;
}
