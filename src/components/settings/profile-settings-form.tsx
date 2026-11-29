"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { updateProfileSettings } from "@/lib/actions/settings";
import {
  profileSettingsSchema,
  type ProfileSettingsInput,
} from "@/lib/validations/settings";
import type { ProfileDto } from "@/lib/queries/profile";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardFooter,
  CardTitle,
} from "@/components/ui/card";
import { NumberInput } from "@/components/shared/number-input";
import { SubmitButton } from "@/components/shared/submit-button";
import { applyFieldErrors } from "@/lib/forms";

type Output = Parameters<typeof updateProfileSettings>[0];

export function ProfileSettingsForm({
  profile,
  channels,
  aside,
}: {
  profile: ProfileDto;
  channels: { email: boolean };
  /** Rendered under the Profile card (left column) so the two columns stay level. */
  aside?: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<ProfileSettingsInput, unknown, Output>({
    resolver: zodResolver(profileSettingsSchema),
    defaultValues: {
      displayName: profile.displayName ?? "",
      reminderDays: profile.settings.reminderDays,
      emailReminders: profile.settings.emailReminders,
    },
  });

  function onSubmit(values: Output) {
    startTransition(async () => {
      const result = await updateProfileSettings(values);
      if (!result.ok) {
        applyFieldErrors(form, result.fieldErrors);
        toast.error(result.error);
        return;
      }
      toast.success("Settings saved");
      router.refresh();
    });
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="grid grid-cols-1 gap-6 lg:grid-cols-2"
        noValidate
      >
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Profile</CardTitle>
              <CardDescription>Signed in as {profile.email}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="displayName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Display name</FormLabel>
                    <FormControl>
                      <Input
                        autoComplete="name"
                        {...field}
                        value={field.value ?? ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>
          {aside ? <div className="flex-1 [&>*]:h-full">{aside}</div> : null}
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Reminders</CardTitle>
            <CardDescription>
              A daily digest of overdue and upcoming payments. Runs once a day
              on Vercel Cron (free tier allows one run per day).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <FormField
              control={form.control}
              name="reminderDays"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Remind me this many days before a due date
                  </FormLabel>
                  <FormControl>
                    <NumberInput
                      min={0}
                      max={30}
                      className="w-28"
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      ref={field.ref}
                    />
                  </FormControl>
                  <FormDescription>
                    0 means only overdue items are included.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="emailReminders"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between gap-4 rounded-lg border p-3">
                  <div className="space-y-0.5">
                    <FormLabel>Email digest</FormLabel>
                    <FormDescription>
                      {channels.email
                        ? `Sent to ${profile.email}.`
                        : "Not configured on the server yet (add RESEND_API_KEY to enable). Free tier: 100 emails/day."}
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      disabled={!channels.email}
                      aria-label="Email digest"
                    />
                  </FormControl>
                </FormItem>
              )}
            />
          </CardContent>
          <CardFooter className="mt-auto justify-end">
            <SubmitButton pending={pending}>Save settings</SubmitButton>
          </CardFooter>
        </Card>
      </form>
    </Form>
  );
}
