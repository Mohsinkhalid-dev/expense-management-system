import type { Metadata } from "next";
import Link from "next/link";
import { Activity, AlertCircle, ArrowLeft, Clock } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getActivitySummary, listActivity } from "@/lib/queries/activity";
import { formatDateTime } from "@/lib/dates";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { ActivityTable } from "@/components/settings/activity-table";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "User activity" };

export default async function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const user = await requireUser();
  const { status } = await searchParams;
  const errorsOnly = status === "error";
  const [rows, summary] = await Promise.all([
    listActivity(user.id, { status: errorsOnly ? "error" : undefined }),
    getActivitySummary(user.id),
  ]);

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          href="/settings"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Settings
        </Link>
        <PageHeader
          title="User activity"
          description="What you did in the app and anything that failed, newest first. Kept for 90 days."
          actions={
            <div
              className="flex gap-1 rounded-lg border bg-card p-1"
              role="group"
              aria-label="Filter activity"
            >
              <Button
                asChild
                size="sm"
                variant={errorsOnly ? "ghost" : "secondary"}
              >
                <Link
                  href="/settings/activity"
                  aria-current={errorsOnly ? undefined : "page"}
                >
                  All
                </Link>
              </Button>
              <Button
                asChild
                size="sm"
                variant={errorsOnly ? "secondary" : "ghost"}
              >
                <Link
                  href="/settings/activity?status=error"
                  aria-current={errorsOnly ? "page" : undefined}
                >
                  Errors only
                </Link>
              </Button>
            </div>
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Actions · last 7 days"
          value={summary.actionsLast7Days}
          icon={Activity}
          tone="info"
          hint="Successful adds, edits, payments and deletes"
        />
        <StatCard
          label="Errors · last 7 days"
          value={summary.errorsLast7Days}
          icon={AlertCircle}
          tone={summary.errorsLast7Days > 0 ? "negative" : "default"}
          hint={
            summary.errorsLast7Days > 0
              ? "Something was refused or failed"
              : "Nothing failed"
          }
        />
        <StatCard
          label="Last activity"
          value={
            summary.lastActivityAt
              ? formatDateTime(summary.lastActivityAt)
              : "—"
          }
          icon={Clock}
          hint="Pakistan time"
        />
      </div>

      <ActivityTable rows={rows} errorsOnly={errorsOnly} />
    </div>
  );
}
