import { getHandle } from "@/db";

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
