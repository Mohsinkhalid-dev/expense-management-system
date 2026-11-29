"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Mail, User } from "lucide-react";
import { toast } from "sonner";
import { requestPasswordReset, signIn, signUp } from "@/lib/actions/auth";
import { applyFieldErrors } from "@/lib/forms";
import { safeRedirectPath } from "@/lib/redirect";
import {
  requestPasswordResetSchema,
  signInSchema,
  signUpSchema,
  type RequestPasswordResetInput,
  type SignInInput,
  type SignUpInput,
} from "@/lib/validations/auth";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { IconInput } from "@/components/shared/icon-input";
import { PasswordInput } from "@/components/shared/password-input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AnimatedHeight } from "@/components/shared/animated-height";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Alert, AlertDescription } from "@/components/ui/alert";

/** Entrance for the content swapped inside the card (tabs, or the forgot-password step). */
const VIEW_ENTER = "animate-in fade-in slide-in-from-bottom-1 duration-300";
/** Primary submit button on this page: full width + a little tactile press feedback. */
const SUBMIT_CLASS = "w-full transition-transform active:scale-[0.98]";

type View = "tabs" | "forgot-request";

export function LoginForm({
  next,
  initialError,
}: {
  next?: string;
  initialError?: string;
}) {
  const [error, setError] = useState<string | undefined>(initialError);
  const [notice, setNotice] = useState<string | undefined>();
  const [view, setView] = useState<View>("tabs");

  function goTo(nextView: View) {
    setError(undefined);
    setNotice(undefined);
    setView(nextView);
  }

  return (
    <Card className="animate-in fade-in slide-in-from-bottom-2 shadow-lg shadow-foreground/5 duration-500">
      <CardHeader className="pb-4">
        <CardTitle className="text-base">
          {view === "tabs" ? "Welcome back" : "Reset your password"}
        </CardTitle>
        <CardDescription>
          {view === "tabs"
            ? "Sign in to continue, or create your personal account."
            : "Enter your email and we'll send you a link to reset your password."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <AnimatedHeight>
          {error ? (
            <Alert
              variant="destructive"
              className="animate-in fade-in slide-in-from-top-1 mb-4 duration-200"
            >
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          {notice ? (
            <Alert className="animate-in fade-in slide-in-from-top-1 mb-4 duration-200">
              <AlertDescription>{notice}</AlertDescription>
            </Alert>
          ) : null}

          {view === "tabs" ? (
            <Tabs
              defaultValue="sign-in"
              onValueChange={() => setError(undefined)}
            >
              <TabsList className="mb-4 grid w-full grid-cols-2">
                <TabsTrigger value="sign-in">Sign in</TabsTrigger>
                <TabsTrigger value="sign-up">Create account</TabsTrigger>
              </TabsList>
              <TabsContent value="sign-in" className={VIEW_ENTER}>
                <SignInForm
                  next={next}
                  onError={setError}
                  onForgotPassword={() => goTo("forgot-request")}
                />
              </TabsContent>
              <TabsContent value="sign-up" className={VIEW_ENTER}>
                <SignUpForm onError={setError} onNotice={setNotice} />
              </TabsContent>
            </Tabs>
          ) : (
            <div className={VIEW_ENTER}>
              <ForgotPasswordRequestForm
                onError={setError}
                onSent={(notice) => {
                  setNotice(notice);
                  goTo("tabs");
                }}
                onBack={() => goTo("tabs")}
              />
            </div>
          )}
        </AnimatedHeight>
      </CardContent>
    </Card>
  );
}

function SignInForm({
  next,
  onError,
  onForgotPassword,
}: {
  next?: string;
  onError: (m?: string) => void;
  onForgotPassword: () => void;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  // Two visible stages: the Auth round trip, then the navigation that renders the dashboard.
  // The button stays busy through both so the user never sees an idle form before the page changes.
  const [phase, setPhase] = useState<"idle" | "auth" | "nav">("idle");
  const form = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  function onSubmit(values: SignInInput) {
    onError(undefined);
    setPhase("auth");
    startTransition(async () => {
      const result = await signIn(values);
      if (!result.ok) {
        setPhase("idle");
        onError(result.error);
        return;
      }
      setPhase("nav");
      toast.success("Signed in");
      router.replace(safeRedirectPath(next, result.data.redirectTo));
    });
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-4"
        noValidate
      >
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <IconInput
                  icon={Mail}
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="you@example.com"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <div className="flex items-center justify-between">
                <FormLabel>Password</FormLabel>
                <button
                  type="button"
                  onClick={onForgotPassword}
                  className="text-xs font-medium text-link hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <FormControl>
                <PasswordInput
                  autoComplete="current-password"
                  placeholder="••••••••"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button
          type="submit"
          className={SUBMIT_CLASS}
          disabled={phase !== "idle"}
        >
          {phase !== "idle" ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : null}
          {phase === "auth"
            ? "Signing in…"
            : phase === "nav"
              ? "Opening your dashboard…"
              : "Sign in"}
        </Button>
      </form>
    </Form>
  );
}

function SignUpForm({
  onError,
  onNotice,
}: {
  onError: (m?: string) => void;
  onNotice: (m?: string) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { displayName: "", email: "", password: "" },
  });

  function onSubmit(values: SignUpInput) {
    onError(undefined);
    startTransition(async () => {
      const result = await signUp(values);
      if (!result.ok) {
        applyFieldErrors(form, result.fieldErrors);
        onError(result.error);
        return;
      }
      if (result.data.needsConfirmation) {
        onNotice(
          "Account created. Check your inbox and click the confirmation link, then sign in.",
        );
        form.reset();
        return;
      }
      toast.success("Account created");
      router.replace(result.data.redirectTo);
    });
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-4"
        noValidate
      >
        <FormField
          control={form.control}
          name="displayName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Your name</FormLabel>
              <FormControl>
                <IconInput
                  icon={User}
                  autoComplete="name"
                  placeholder="Ali"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <IconInput
                  icon={Mail}
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="you@example.com"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Password</FormLabel>
              <FormControl>
                <PasswordInput
                  autoComplete="new-password"
                  placeholder="At least 6 characters"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" className={SUBMIT_CLASS} disabled={pending}>
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : null}
          Create account
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          This is a personal app. After creating your account you can disable
          sign-ups in Supabase.
        </p>
      </form>
    </Form>
  );
}

function ForgotPasswordRequestForm({
  onError,
  onSent,
  onBack,
}: {
  onError: (m?: string) => void;
  onSent: (notice: string) => void;
  onBack: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const form = useForm<RequestPasswordResetInput>({
    resolver: zodResolver(requestPasswordResetSchema),
    defaultValues: { email: "" },
  });

  function onSubmit(values: RequestPasswordResetInput) {
    onError(undefined);
    startTransition(async () => {
      const result = await requestPasswordReset(values);
      if (!result.ok) {
        onError(result.error);
        return;
      }
      onSent(
        `If ${values.email} has an account, a reset link has been sent — check your inbox.`,
      );
    });
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-4"
        noValidate
      >
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <IconInput
                  icon={Mail}
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="you@example.com"
                  autoFocus
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" className={SUBMIT_CLASS} disabled={pending}>
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : null}
          Send reset link
        </Button>
        <button
          type="button"
          onClick={onBack}
          className="block w-full text-center text-xs font-medium text-link hover:underline"
        >
          Back to sign in
        </button>
      </form>
    </Form>
  );
}
