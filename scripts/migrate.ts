import fs from "node:fs";
import { getHandle } from "@/db";

// Variables already set in the shell take precedence over .env.
if (fs.existsSync(".env")) process.loadEnvFile(".env");

async function main() {
  const handle = getHandle();
  await handle.migrate();
  await handle.close();
  console.log("Migrations applied.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
