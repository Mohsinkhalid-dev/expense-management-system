import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { localJwks } from "@/lib/supabase/jwks";

export const dynamic = "force-dynamic";

/**
 * Deployment check: which required settings are present (names and booleans only, never values)
 * and whether the database answers. 200 when the app can run, 503 otherwise.
 */
export async function GET() {
  const env = {
    NEXT_PUBLIC_SUPABASE_URL: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    DATABASE_URL: Boolean(process.env.DATABASE_URL),
    SUPABASE_JWKS: Boolean(localJwks()),
    CRON_SECRET: Boolean(process.env.CRON_SECRET),
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL ?? null,
  };

  let database: { ok: boolean; ms?: number; error?: string } = { ok: false, error: "DATABASE_URL is not set" };
  if (env.DATABASE_URL) {
    const started = Date.now();
    try {
      await db.execute(sql`select 1`);
      database = { ok: true, ms: Date.now() - started };
    } catch (error) {
      database = { ok: false, error: error instanceof Error ? error.message : "unknown error" };
    }
  }

  const ok = env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY && database.ok;
  return NextResponse.json(
    { ok, env, database, region: process.env.VERCEL_REGION ?? null },
    { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
