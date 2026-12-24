export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const { getHandle } = await import("@/db");
  const handle = getHandle();
  // The embedded database belongs to this process only, so it migrates itself.
  // A real PostgreSQL server is migrated explicitly with `npm run db:migrate`.
  if (handle.embedded) await handle.migrate();
}
