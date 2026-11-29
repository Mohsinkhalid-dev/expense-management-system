import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

type Database = ReturnType<typeof drizzle<typeof schema>>;

const globalForDb = globalThis as unknown as { __emsDb?: Database };

function createDatabase(): Database {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.");
  }
  // node-postgres, not postgres-js: through Supabase's transaction pooler (port 6543) every
  // parameterized query is one round trip here, whereas postgres-js in the `prepare: false` mode
  // that pooler requires first sends a Describe and waits (two round trips, ~200ms from Pakistan)
  // and its split protocol occasionally left a backend stuck in ClientRead until the 2-minute
  // statement_timeout — the "login takes minutes" symptom. Pool of 10 so the dashboard's queries
  // run in a single batch; idle connections are kept for 10 minutes because a cold connect to the
  // pooler costs ~0.5s and the transaction pooler holds no database backend for an idle client.
  // Supabase's transaction pooler allows 200 client connections per project. A long-lived dev
  // server can hold a generous pool, but every serverless instance that spins up adds its own
  // pool and frozen instances keep theirs open — 15 per instance exhausted the limit within
  // minutes (EMAXCONN, every query failing). Serverless gets a small pool that lets go quickly.
  const serverless = Boolean(process.env.VERCEL);
  const pool = new Pool({
    connectionString: url,
    max: serverless ? 4 : 15,
    idleTimeoutMillis: serverless ? 20_000 : 600_000,
    connectionTimeoutMillis: 10_000,
    // A laptop's idle sockets die silently (sleep, Wi-Fi/NAT change, pooler-side drop): keepAlive
    // lets the kernel notice so pg evicts the client, and query_timeout turns a query that still
    // lands on a dead socket into a 15s failure instead of a multi-minute hang.
    keepAlive: true,
    keepAliveInitialDelayMillis: 30_000,
    query_timeout: 15_000,
    allowExitOnIdle: true,
  });
  // pg emits 'error' on an idle client the server dropped; with no listener that is an uncaught
  // exception that takes the whole process down. The client is already out of the pool by then.
  pool.on("error", (error) => console.error("[db] idle client error:", error.message));
  return drizzle(pool, { schema });
}

/** Lazily created on first use so importing this module never fails (e.g. during `next build`). */
function getDatabase(): Database {
  if (!globalForDb.__emsDb) globalForDb.__emsDb = createDatabase();
  return globalForDb.__emsDb;
}

export const db: Database = new Proxy({} as Database, {
  get(_target, prop, receiver) {
    const real = getDatabase();
    const value = Reflect.get(real, prop, receiver === undefined ? real : real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});

/**
 * Opens `n` pooled connections ahead of the first query. Called off the critical path (server
 * start, and while a sign-in waits on the Auth API) so the first protected page never pays the
 * ~0.5s cold connect itself. Never throws; a failure just means the first query connects.
 */
export async function warmPool(n?: number): Promise<void> {
  try {
    const pool = getDatabase().$client;
    const count = Math.min(n ?? (process.env.VERCEL ? 2 : 10), pool.options.max ?? 4);
    await Promise.allSettled(Array.from({ length: count }, () => pool.connect().then((client) => client.release())));
  } catch (error) {
    console.error("[db] warm-up failed:", error instanceof Error ? error.message : "unknown error");
  }
}

export type Db = Database;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export { schema };
