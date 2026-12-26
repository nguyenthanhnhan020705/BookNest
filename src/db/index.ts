import fs from "node:fs";
import path from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzleOnPool } from "./pool";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
/** Accepts either `db` or the `tx` given to `db.transaction`. */
export type DbOrTx = Db | Parameters<Parameters<Db["transaction"]>[0]>[0];

const MIGRATIONS = path.join(process.cwd(), "drizzle");
const PGLITE = "pglite://";
/** Connections of one server process. */
export const POOL_SIZE = 5;

type Handle = { db: Db; migrate: () => Promise<void>; embedded: boolean; close: () => Promise<void> };
const store = globalThis as unknown as { __booknestDb?: Handle };

function databaseUrl(): string {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  if (process.env.VITEST) return `${PGLITE}memory`;
  if (process.env.NODE_ENV === "production") {
    throw new Error("DATABASE_URL is required in production. See .env.example.");
  }
  return `${PGLITE}.data/pglite`;
}

/* The drivers are required lazily so that production never loads the embedded database. */
/* eslint-disable @typescript-eslint/no-require-imports */
function connect(): Handle {
  const url = databaseUrl();
  if (url.startsWith(PGLITE)) {
    const { PGlite } = require("@electric-sql/pglite") as typeof import("@electric-sql/pglite");
    const { drizzle } = require("drizzle-orm/pglite") as typeof import("drizzle-orm/pglite");
    const { migrate } = require("drizzle-orm/pglite/migrator") as typeof import("drizzle-orm/pglite/migrator");
    const target = url.slice(PGLITE.length);
    if (target !== "memory") fs.mkdirSync(path.dirname(path.resolve(target)), { recursive: true });
    const client = target === "memory" ? new PGlite() : new PGlite(path.resolve(target));
    const db = drizzle(client, { schema });
    return {
      db: db as unknown as Db,
      migrate: () => migrate(db, { migrationsFolder: MIGRATIONS }),
      embedded: true,
      close: () => client.close(),
    };
  }
  const { Pool } = require("pg") as typeof import("pg");
  const { migrate } = require("drizzle-orm/node-postgres/migrator") as typeof import("drizzle-orm/node-postgres/migrator");
  const pool = new Pool({ connectionString: url, max: POOL_SIZE, connectionTimeoutMillis: 10_000 });
  // Without a handler, an idle connection closed by the server would crash the process.
  pool.on("error", (error) => console.error("Idle database connection failed:", error.message));
  // The pool only listens while a connection is idle, and a transaction can wait for the object store.
  pool.on("connect", (client) => client.on("error", (error) => console.error("Database connection failed:", error.message)));
  const db = drizzleOnPool(pool);
  return {
    db: db as unknown as Db,
    migrate: () => migrate(db, { migrationsFolder: MIGRATIONS }),
    embedded: false,
    close: () => pool.end(),
  };
}
/* eslint-enable @typescript-eslint/no-require-imports */

export function getHandle(): Handle {
  return (store.__booknestDb ??= connect());
}

/** Connects on first use, so importing this module during `next build` needs no database. */
export const db: Db = new Proxy({} as Db, {
  get(_target, prop) {
    const real = getHandle().db;
    const value = Reflect.get(real, prop, real) as unknown;
    return typeof value === "function" ? value.bind(real) : value;
  },
});
