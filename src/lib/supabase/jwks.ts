import type { SupabaseClient } from "@supabase/supabase-js";

type GetClaimsOptions = NonNullable<Parameters<SupabaseClient["auth"]["getClaims"]>[1]>;
export type Jwks = NonNullable<GetClaimsOptions["jwks"]>;

let cached: Jwks | null | undefined;

/**
 * The project's public JWT signing keys from SUPABASE_JWKS (the JSON served at
 * <SUPABASE_URL>/auth/v1/.well-known/jwks.json). Handing them to getClaims() makes session
 * verification fully offline — otherwise each server bundle (proxy and app) fetches the JWKS on
 * its first request and again every 10 minutes, serially on the login → dashboard path. A key id
 * that is not in this set still falls back to a network fetch, so key rotation stays safe.
 */
export function localJwks(): Jwks | undefined {
  if (cached === undefined) {
    cached = null;
    const raw = process.env.SUPABASE_JWKS;
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as { keys?: unknown };
        if (Array.isArray(parsed.keys) && parsed.keys.length > 0) cached = parsed as Jwks;
      } catch {
        console.error("[auth] SUPABASE_JWKS is not valid JSON; falling back to fetching the JWKS");
      }
    }
  }
  return cached ?? undefined;
}
