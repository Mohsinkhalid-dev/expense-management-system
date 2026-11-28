import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import postgres from "postgres";

export const LOCAL_DB = { port: 5433, database: "ems", user: "postgres", password: "postgres" };

export type LocalPg = { url: string; stop: () => Promise<void> };

/**
 * Boots an embedded Postgres, creates the `auth.users` stub that the migration references,
 * applies every SQL file in ./drizzle (idempotently, tracked in a tiny migrations table).
 */
export async function startLocalPostgres(opts: { dataDir: string; port: number; database: string }): Promise<LocalPg> {
  const pg = new EmbeddedPostgres({
    databaseDir: opts.dataDir,
    user: LOCAL_DB.user,
    password: LOCAL_DB.password,
    port: opts.port,
    persistent: true,
    onLog: () => {},
    onError: (msg) => {
      if (String(msg).includes("FATAL")) console.error(String(msg));
    },
  });
  const fresh = !existsSync(path.join(opts.dataDir, "PG_VERSION"));
  if (fresh) await pg.initialise();
  await pg.start();
  if (fresh) await pg.createDatabase(opts.database);

  const url = `postgres://${LOCAL_DB.user}:${LOCAL_DB.password}@127.0.0.1:${opts.port}/${opts.database}`;
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    await sql.unsafe(`create schema if not exists auth;
      create table if not exists auth.users (id uuid primary key, email text);
      create table if not exists public.__local_migrations (name text primary key, applied_at timestamptz default now());`);
    const dir = path.resolve("drizzle");
    const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
    for (const f of files) {
      const [done] = await sql`select 1 from public.__local_migrations where name = ${f}`;
      if (done) continue;
      const body = readFileSync(path.join(dir, f), "utf8");
      const statements = body.split("--> statement-breakpoint").map((s) => s.trim()).filter(Boolean);
      for (const st of statements) await sql.unsafe(st);
      await sql`insert into public.__local_migrations (name) values (${f})`;
    }
  } finally {
    await sql.end();
  }
  return {
    url,
    stop: async () => {
      await pg.stop();
    },
  };
}
