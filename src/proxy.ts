import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except static files, images, and the two routes that must work
     * without a Supabase session or Supabase env at all: the cron (guarded by CRON_SECRET) and
     * the health check that reports missing configuration.
     */
    "/((?!_next/static|_next/image|favicon.ico|api/cron|api/health|banks/|icons/|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
