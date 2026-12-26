import fs from "node:fs";
import { getHandle } from "@/db";
import { moveFilesToObjectStore } from "@/features/reader/move-files";
import { getObjectStore } from "@/lib/object-store";

// Variables already set in the shell take precedence over .env.
if (fs.existsSync(".env")) process.loadEnvFile(".env");

async function main() {
  const store = getObjectStore();
  if (!store) throw new Error("The object store is not configured. Set the S3_* variables; see .env.example.");
  const handle = getHandle();
  try {
    const { moved, failed } = await moveFilesToObjectStore(store, (done, total) => console.log(`Moved ${done}/${total}`));
    console.log(`Done: ${moved} moved, ${failed} failed.`);
    if (failed > 0) {
      console.error("Files that failed are still in the database. Run this command again to retry them.");
      process.exitCode = 1;
    }
  } finally {
    await handle.close();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
