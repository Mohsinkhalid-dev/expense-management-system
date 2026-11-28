import path from "node:path";
import { startLocalPostgres, LOCAL_DB } from "./local-postgres";

const TEST_PORT = 5434;

export default async function globalSetup() {
  const { url, stop } = await startLocalPostgres({ dataDir: path.resolve(".local-pg/test"), port: TEST_PORT, database: LOCAL_DB.database });
  process.env.DATABASE_URL = url;
  process.env.TEST_DATABASE_URL = url;
  return async () => {
    await stop();
  };
}
