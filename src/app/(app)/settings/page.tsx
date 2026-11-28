import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getProfile } from "@/lib/queries/profile";
import { listCategoryTree } from "@/lib/queries/categories";
import { PageHeader } from "@/components/shared/page-header";
import { ProfileSettingsForm } from "@/components/settings/profile-settings-form";
import { ThemeToggle } from "@/components/settings/theme-toggle";
import { CategoryManager } from "@/components/settings/category-manager";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const [profile, tree] = await Promise.all([getProfile(user.id), listCategoryTree(user.id)]);
  if (!profile) return null;
  const channels = { email: Boolean(process.env.RESEND_API_KEY) };

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Profile, reminders and categories." />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <ProfileSettingsForm profile={profile} channels={channels} />
          <ThemeToggle />
          <Card>
            <CardHeader>
              <CardTitle className="text-base">About</CardTitle>
              <CardDescription>Free-tier services in use and their limits.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>Database, sign-in and PDF storage run on the Supabase free tier (500 MB database, 1 GB files). The project pauses after 7 idle days and can be restored from the Supabase dashboard.</p>
              <p>Hosting and the daily reminder job run on the Vercel Hobby plan (one cron run per day).</p>
              <p>Bank logos come from free favicon services with a monogram fallback; drop an official logo into <code className="rounded bg-muted px-1">public/banks/&lt;code&gt;.svg</code> to override.</p>
            </CardContent>
          </Card>
        </div>
        <CategoryManager tree={tree} />
      </div>
    </div>
  );
}
