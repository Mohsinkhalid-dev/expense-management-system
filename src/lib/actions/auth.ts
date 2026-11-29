"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { warmPool } from "@/lib/db";
import { requireUserId } from "@/lib/auth";
import { logActivity } from "@/lib/activity-log";
import {
  requestPasswordResetSchema,
  signInSchema,
  signUpSchema,
  type RequestPasswordResetInput,
  type SignInInput,
  type SignUpInput,
} from "@/lib/validations/auth";
import { fail, fromZodError, guard, ok, type ActionResult } from "./_shared";

function appUrl() {
  return process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
}

export async function signIn(
  input: SignInInput,
): Promise<ActionResult<{ redirectTo: string }>> {
  return guard("signIn", async () => {
    const parsed = signInSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    // The login page touches no database, so the pool is cold exactly when /dashboard needs it.
    // Overlap the ~0.5s pooler connect with the Auth round trip instead of paying it afterwards.
    void warmPool();
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
    if (error) return fail(friendlyAuthError(error.message));
    // guard() cannot see the new session yet (cookies are set in this same response), so log here.
    if (data.user) void logActivity(data.user.id, "signIn", "ok");
    return ok({ redirectTo: "/dashboard" });
  });
}

/**
 * Creates the account. When the project requires email confirmation (the default), there is no
 * session yet (`needsConfirmation: true`) — the UI shows "check your inbox" and the user clicks
 * the confirmation link, which lands on /auth/callback and signs them in automatically.
 */
export async function signUp(
  input: SignUpInput,
): Promise<ActionResult<{ needsConfirmation: boolean; redirectTo: string }>> {
  return guard("signUp", async () => {
    const parsed = signUpSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: { display_name: parsed.data.displayName },
        emailRedirectTo: `${appUrl()}/auth/callback`,
      },
    });
    if (error) return fail(friendlyAuthError(error.message));
    // Supabase deliberately returns a 200 with no `error` for an email that is already
    // registered and confirmed (to avoid leaking which emails exist) — it hands back a user
    // object with an EMPTY identities array instead of a real one. That is the only reliable
    // signal; a brand-new sign-up always has at least one identity.
    if (data.user && data.user.identities?.length === 0) {
      return fail("This email is already registered. Try signing in instead.", {
        email: ["Already registered"],
      });
    }
    const needsConfirmation = !data.session;
    return ok({ needsConfirmation, redirectTo: "/dashboard" });
  });
}

export async function signOut(): Promise<never> {
  const userId = await requireUserId();
  if (userId) await logActivity(userId, "signOut", "ok");
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

/**
 * "Forgot password": emails a reset LINK (not a code) that lands on /reset-password, where the
 * client-side Supabase SDK detects the recovery session and shows a "set new password" form.
 * Never reveals whether the email was registered — same response either way, so this can't be
 * used to probe for existing accounts.
 */
export async function requestPasswordReset(
  input: RequestPasswordResetInput,
): Promise<ActionResult> {
  return guard("requestPasswordReset", async () => {
    const parsed = requestPasswordResetSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(
      parsed.data.email,
      {
        redirectTo: `${appUrl()}/reset-password`,
      },
    );
    if (error && error.message.toLowerCase().includes("rate limit")) {
      return fail("Too many attempts. Please wait a minute and try again.");
    }
    if (error) {
      // Swallow "user not found"-style errors deliberately; only real failures (e.g. rate limit) surface.
      console.error("[auth:requestPasswordReset]", error.message);
    }
    return ok(undefined);
  });
}

function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials"))
    return "Incorrect email or password.";
  if (m.includes("email not confirmed"))
    return "Please confirm your email address first, then sign in.";
  if (m.includes("already registered"))
    return "An account with this email already exists. Sign in instead.";
  if (m.includes("rate limit"))
    return "Too many attempts. Please wait a minute and try again.";
  if (m.includes("signups not allowed"))
    return "Sign-ups are disabled for this app.";
  return message;
}
