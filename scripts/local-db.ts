/**
 * Starts an embedded PostgreSQL for local development/QA without Supabase.
 *
 *   npx tsx scripts/local-db.ts            # start (and initialise + migrate on first run)
 *   npx tsx scripts/local-db.ts --seed     # also insert synthetic sample data
 *   npx tsx scripts/seed-local.ts          # seed an already-running local database
 *
 * Then run the app with:
 *   DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5433/ems LOCAL_DEV_USER_ID=<uuid> npm run dev
 */
import path from "node:path";
import { startLocalPostgres, LOCAL_DB } from "../tests/setup/local-postgres";

async function main() {
  const seed = process.argv.includes("--seed");
  const { url, stop } = await startLocalPostgres({ dataDir: path.resolve(".local-pg/dev"), port: LOCAL_DB.port, database: LOCAL_DB.database });
  process.env.DATABASE_URL = url;
  console.log(`[local-db] Postgres ready at ${url}`);
  if (seed) {
    const { seedSampleData } = await import("../tests/setup/seed-sample");
    const userId = await seedSampleData();
    console.log(`[local-db] Seeded synthetic data for LOCAL_DEV_USER_ID=${userId}`);
  }
  console.log("[local-db] Press Ctrl+C to stop.");
  const shutdown = async () => {
    await stop();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  await new Promise(() => {});
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
