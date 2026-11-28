import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import type { JwtPayload, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { localJwks } from "@/lib/supabase/jwks";
import { db } from "@/lib/db";
import { profiles } from "@/lib/db/schema";
import { seedUserData } from "@/lib/db/seed-user";

/**
 * Local-only auth bypass for development/QA without a Supabase project.
 * Active only when NODE_ENV !== "production" AND LOCAL_DEV_USER_ID is set.
 */
export function localDevUser(): User | null {
  if (process.env.NODE_ENV === "production") return null;
  const id = process.env.LOCAL_DEV_USER_ID;
  if (!id) return null;
  return {
    id,
    email: process.env.LOCAL_DEV_USER_EMAIL ?? "dev@example.com",
    user_metadata: { display_name: process.env.LOCAL_DEV_USER_NAME ?? "Dev User" },
    app_metadata: {},
    aud: "authenticated",
    created_at: new Date(0).toISOString(),
  } as User;
}

/**
 * Current Supabase user, memoised per request. Built from the session JWT's claims, which
 * getClaims() verifies locally against the project's cached JWKS — no Auth-server round trip
 * per render (it falls back to getUser() by itself if a project ever uses symmetric keys).
 */
export const getUser = cache(async (): Promise<User | null> => {
  const local = localDevUser();
  if (local) return local;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims(undefined, { jwks: localJwks() });
  return data?.claims ? userFromClaims(data.claims) : null;
});

function userFromClaims(claims: JwtPayload): User | null {
  if (!claims.sub) return null;
  return {
    id: claims.sub,
    email: claims.email,
    user_metadata: claims.user_metadata ?? {},
    app_metadata: claims.app_metadata ?? {},
    aud: Array.isArray(claims.aud) ? (claims.aud[0] ?? "authenticated") : (claims.aud ?? "authenticated"),
    is_anonymous: claims.is_anonymous ?? false,
    created_at: new Date(0).toISOString(),
  } as User;
}

/** Redirects to /login when there is no session. Use at the top of every page. */
export async function requireUser(): Promise<User> {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}

/** Like requireUser, but returns null instead of redirecting (for Server Actions). */
export async function requireUserId(): Promise<string | null> {
  const user = await getUser();
  return user?.id ?? null;
}

/**
 * Idempotently creates the profile row and seeds system categories on first visit.
 * Called once per request from the protected layout; cost is one PK lookup when already set up.
 */
export const ensureProfile = cache(async (user: User) => {
  const existing = await db.query.profiles.findFirst({ where: eq(profiles.id, user.id), columns: { id: true } });
  if (existing) return;
  await db.transaction(async (tx) => {
    await seedUserData(tx, {
      id: user.id,
      email: user.email ?? "",
      displayName: (user.user_metadata?.display_name as string | undefined) ?? null,
    });
  });
});
