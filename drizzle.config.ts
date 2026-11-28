import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

// Next.js itself loads .env.local automatically for `next dev`/`next build`, but drizzle-kit
// runs as a standalone CLI outside that process, so it needs to load the same file explicitly.
config({ path: ".env.local" });

// drizzle-kit runs migrations over a session connection. Prefer DIRECT_URL (Supabase
// session pooler / direct port 5432); fall back to DATABASE_URL.
const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "";

export default defineConfig({
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url },
  schemaFilter: ["public"],
  strict: true,
  verbose: true,
});
