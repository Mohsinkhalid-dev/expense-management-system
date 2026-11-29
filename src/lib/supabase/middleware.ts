import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { localJwks } from "./jwks";

const PUBLIC_PATHS = ["/login", "/auth", "/reset-password"];

function isPublic(pathname: string) {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Refreshes the Supabase session cookie and guards private routes. Used by src/proxy.ts. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  // Local-only auth bypass (never active in production). Mirrors lib/auth.ts localDevUser().
  if (process.env.NODE_ENV !== "production" && process.env.LOCAL_DEV_USER_ID) {
    const { pathname } = request.nextUrl;
    // "/" is a convenience landing page under the bypass, but "/login" stays reachable so the
    // real sign-in/sign-up screen can still be previewed locally (it just can't submit without
    // a real Supabase project behind NEXT_PUBLIC_SUPABASE_URL).
    if (pathname === "/") {
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      url.search = "";
      return NextResponse.redirect(url);
    }
    return response;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    // Without these every matched route would throw inside createServerClient and surface as an
    // opaque 500; say what is missing instead (names only, never values).
    return new NextResponse(
      "Server is not configured: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in the hosting environment (see .env.example), then redeploy. Check /api/health for details.",
      { status: 503, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } },
    );
  }

  const supabase = createServerClient(
    supabaseUrl,
    supabaseKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // IMPORTANT: do not add logic between createServerClient and getClaims().
  // getClaims() verifies the JWT locally against the project's (cached) JWKS instead of
  // round-tripping to the Auth server on every request; it still refreshes an expired
  // session through the cookie adapter above, exactly like getUser() did.
  const { data } = await supabase.auth.getClaims(undefined, { jwks: localJwks() });
  const user = data?.claims ?? null;

  const { pathname } = request.nextUrl;

  // Supabase sends auth links to the project's Site URL root when the requested redirect is not
  // on its allow-list; forward that `/?code=` landing to the callback so the link still signs in.
  if (pathname === "/" && request.nextUrl.searchParams.has("code")) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/callback";
    return NextResponse.redirect(url);
  }

  if (!user && !isPublic(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = pathname !== "/" ? `?next=${encodeURIComponent(pathname)}` : "";
    return NextResponse.redirect(url);
  }

  if (user && (pathname === "/login" || pathname === "/")) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}
