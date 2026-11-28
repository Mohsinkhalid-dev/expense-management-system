/** Runs once when the server process starts (dev, `next start`, and every Vercel cold start). */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !process.env.DATABASE_URL) return;
  const { warmPool } = await import("@/lib/db");
  // Not awaited: readiness should not wait on the pooler, and the first request can still open
  // its own connection if the warm-up has not finished yet.
  void warmPool();
}
