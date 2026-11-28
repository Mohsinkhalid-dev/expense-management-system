/** Seeds synthetic sample data into an already-running local database (see scripts/local-db.ts). */
process.env.DATABASE_URL ??= "postgres://postgres:postgres@127.0.0.1:5433/ems";

async function main() {
  const { seedSampleData } = await import("../tests/setup/seed-sample");
  const userId = await seedSampleData();
  console.log(`[seed-local] Done. LOCAL_DEV_USER_ID=${userId}`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
