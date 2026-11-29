import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle, ArrowLeft, BellRing, CalendarClock } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getProfile } from "@/lib/queries/profile";
import { listDuePayables } from "@/lib/queries/payment-alerts";
import { todayISO } from "@/lib/dates";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { PaymentAlertsList } from "@/components/settings/payment-alerts-list";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Upcoming payments & alerts" };

const FILTERS = [
  { key: "all", label: "All", href: "/settings/alerts" },
  { key: "overdue", label: "Overdue", href: "/settings/alerts?filter=overdue" },
  { key: "week", label: "This week", href: "/settings/alerts?filter=week" },
] as const;

export default async function AlertsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const user = await requireUser();
  const { filter: raw } = await searchParams;
  const filter = raw === "overdue" || raw === "week" ? raw : "all";
  const today = todayISO();
  const [all, profile] = await Promise.all([
    listDuePayables(user.id, today),
    getProfile(user.id),
  ]);
  const rows = all.filter((r) =>
    filter === "overdue"
      ? r.daysLeft < 0
      : filter === "week"
        ? r.daysLeft >= 0 && r.daysLeft <= 7
        : true,
  );
  const overdueCount = all.filter((r) => r.daysLeft < 0).length;
  const weekCount = all.filter(
    (r) => r.daysLeft >= 0 && r.daysLeft <= 7,
  ).length;
  const alertsOn = all.filter((r) => r.alert?.enabled).length;
  const emailConfigured = Boolean(process.env.RESEND_API_KEY);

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
          title="Upcoming payments & alerts"
          description="Everything unpaid that is overdue or due in the next 30 days. Switch on an email alert per payment to be told before its due date."
          actions={
            <div
              className="flex gap-1 rounded-lg border bg-card p-1"
              role="group"
              aria-label="Filter payments"
            >
              {FILTERS.map((f) => (
                <Button
                  key={f.key}
                  asChild
                  size="sm"
                  variant={filter === f.key ? "secondary" : "ghost"}
                >
                  <Link
                    href={f.href}
                    aria-current={filter === f.key ? "page" : undefined}
                  >
                    {f.label}
                  </Link>
                </Button>
              ))}
            </div>
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Overdue"
          value={overdueCount}
          icon={AlertCircle}
          tone={overdueCount > 0 ? "negative" : "default"}
          hint="Past their due date, still unpaid"
        />
        <StatCard
          label="Due in 7 days"
          value={weekCount}
          icon={CalendarClock}
          tone="warning"
          hint="Including today"
        />
        <StatCard
          label="Email alerts on"
          value={alertsOn}
          icon={BellRing}
          tone="info"
          hint={
            emailConfigured
              ? `Sent to ${profile?.email ?? "your email"} at 8:00 am`
              : "Email is not configured on the server yet"
          }
        />
      </div>

      <PaymentAlertsList
        rows={rows}
        defaultDaysBefore={profile?.settings.reminderDays ?? 3}
        emailConfigured={emailConfigured}
        today={today}
        filter={filter}
      />
    </div>
  );
}
