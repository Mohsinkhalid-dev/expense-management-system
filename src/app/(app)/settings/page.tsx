import type { Metadata } from "next";
import Link from "next/link";
import { BellRing, ChevronRight, History, type LucideIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getProfile } from "@/lib/queries/profile";
import { listCategoryTree } from "@/lib/queries/categories";
import { PageHeader } from "@/components/shared/page-header";
import { ProfileSettingsForm } from "@/components/settings/profile-settings-form";
import { ThemeToggle } from "@/components/settings/theme-toggle";
import { CategoryManager } from "@/components/settings/category-manager";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const [profile, tree] = await Promise.all([
    getProfile(user.id),
    listCategoryTree(user.id),
  ]);
  if (!profile) return null;
  const channels = { email: Boolean(process.env.RESEND_API_KEY) };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Profile, reminders, alerts and categories."
      />

      <ProfileSettingsForm
        profile={profile}
        channels={channels}
        aside={<ThemeToggle />}
      />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <LinkCard
          title="Upcoming payments & alerts"
          description="Everything due in the next 30 days in one place, with an email alert you can switch on per payment."
          href="/settings/alerts"
          label="View upcoming payments"
          icon={BellRing}
        />
        <LinkCard
          title="User activity"
          description="Everything you did in the app, and anything that failed, with the time."
          href="/settings/activity"
          label="View activity log"
          icon={History}
        />
      </div>

      <CategoryManager tree={tree} />
    </div>
  );
}

/** Small card whose only content is one link row to a sub-page of Settings. */
function LinkCard({
  title,
  description,
  href,
  label,
  icon: Icon,
}: {
  title: string;
  description: string;
  href: string;
  label: string;
  icon: LucideIcon;
}) {
  return (
    <Card className="justify-between">
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <Link
          href={href}
          className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors hover:bg-accent"
        >
          <span className="inline-flex items-center gap-2">
            <Icon className="size-4 text-muted-foreground" aria-hidden />
            {label}
          </span>
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        </Link>
      </CardContent>
    </Card>
  );
}
