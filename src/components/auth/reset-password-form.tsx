"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { applyFieldErrors } from "@/lib/forms";
import { setNewPasswordSchema, type SetNewPasswordInput } from "@/lib/validations/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PasswordInput } from "@/components/shared/password-input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";

type Status = "checking" | "ready" | "invalid";

/**
 * Lands here from the password-reset email link. Supabase's browser SDK detects the recovery
 * session straight from the URL (hash fragment or ?code=, depending on project settings) and
 * fires a PASSWORD_RECOVERY auth event — this is the officially recommended way to build a
 * reset-password page, since a Server Component has no visibility into that client-only session.
 */
export function ResetPasswordForm() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("checking");
  const [error, setError] = useState<string | undefined>();
  const [pending, startTransition] = useTransition();
  const form = useForm<SetNewPasswordInput>({
    resolver: zodResolver(setNewPasswordSchema),
    defaultValues: { newPassword: "" },
  });

  useEffect(() => {
    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setStatus("ready");
    });
    // The event can fire before this listener attaches; fall back to checking for a session
    // that already exists a moment after mount (e.g. on a fast reload of this same tab).
    const fallback = setTimeout(() => {
      supabase.auth.getSession().then(({ data }) => {
        setStatus((current) => (current === "ready" ? current : data.session ? "ready" : "invalid"));
      });
    }, 1500);
    return () => {
      subscription.unsubscribe();
      clearTimeout(fallback);
    };
  }, []);

  function onSubmit(values: SetNewPasswordInput) {
    setError(undefined);
    startTransition(async () => {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password: values.newPassword });
      if (error) {
        applyFieldErrors(form, { newPassword: [error.message] });
        setError(error.message);
        return;
      }
      toast.success("Password updated — you're signed in");
      router.replace("/dashboard");
    });
  }

  return (
    <Card className="animate-in fade-in slide-in-from-bottom-2 shadow-lg shadow-foreground/5 duration-500">
      <CardHeader className="pb-4">
        <CardTitle className="text-base">Set a new password</CardTitle>
        <CardDescription>Choose a new password for your account.</CardDescription>
      </CardHeader>
      <CardContent>
        {status === "checking" ? (
          <div className="space-y-4">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        ) : status === "invalid" ? (
          <div className="flex flex-col items-center gap-3 py-2 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-status-overdue-bg text-status-overdue-fg">
              <AlertTriangle className="size-5" aria-hidden />
            </span>
            <p className="text-sm text-muted-foreground">
              This reset link is invalid or has expired. Request a new one from the sign-in page.
            </p>
            <Button asChild variant="outline" className="mt-1">
              <Link href="/login">Back to sign in</Link>
            </Button>
          </div>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
              {error ? (
                <Alert variant="destructive" className="animate-in fade-in slide-in-from-top-1 duration-200">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ) : null}
              <FormField
                control={form.control}
                name="newPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>New password</FormLabel>
                    <FormControl>
                      <PasswordInput autoComplete="new-password" placeholder="At least 6 characters" autoFocus {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" className="w-full transition-transform active:scale-[0.98]" disabled={pending}>
                {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                Set new password
              </Button>
            </form>
          </Form>
        )}
      </CardContent>
    </Card>
  );
}
