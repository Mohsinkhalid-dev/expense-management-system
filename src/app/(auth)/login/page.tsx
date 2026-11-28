import type { Metadata } from "next";
import { Wallet } from "lucide-react";
import { warmPool } from "@/lib/db";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  // Nothing on this page needs the database, which is exactly why the pool would be cold for the
  // first protected page after sign-in; start connecting now, off the request path.
  void warmPool();
  const params = await searchParams;
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-muted/40 px-4 py-10">
      {/* Decorative glow — purely visual, clipped by overflow-hidden above so it can never cause scroll.
          Light backgrounds need more pigment to read as a glow than dark ones, so light mode gets a
          stronger tint; dark mode keeps the original, already-tuned values. */}
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
        <div className="absolute -top-24 -left-24 size-80 rounded-full bg-brand/40 blur-3xl dark:size-72 dark:bg-brand/20" />
        <div className="absolute -right-24 -bottom-24 size-80 rounded-full bg-chart-5/35 blur-3xl dark:size-72 dark:bg-chart-5/15" />
      </div>

      <div className="animate-in fade-in slide-in-from-bottom-4 w-full max-w-sm duration-700">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <div className="relative flex size-12 items-center justify-center">
            <div className="absolute inset-0 animate-pulse rounded-2xl bg-brand/50 blur-md dark:bg-brand/30" aria-hidden />
            <div className="relative flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
              <Wallet className="size-6" aria-hidden />
            </div>
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Expense Manager</h1>
            <p className="text-sm text-muted-foreground">Your money, one place, every day.</p>
          </div>
        </div>
        <LoginForm next={params.next} initialError={params.error === "auth" ? "That sign-in link is invalid or has expired." : undefined} />
      </div>
    </main>
  );
}
