import { Wallet } from "lucide-react";
import Link from "next/link";
import { UserMenu } from "./user-menu";
import { RemindersBell } from "./reminders-bell";

export function MobileHeader({ name, email, reminders }: { name: string; email: string; reminders: { overdue: number; dueSoon: number } }) {
  return (
    <header
      className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:hidden"
      style={{ paddingTop: "env(safe-area-inset-top)" }}
    >
      <Link href="/dashboard" className="flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Wallet className="size-4" aria-hidden />
        </span>
        <span className="text-sm font-semibold tracking-tight">Expense Manager</span>
      </Link>
      <div className="flex items-center gap-1">
        <RemindersBell overdue={reminders.overdue} dueSoon={reminders.dueSoon} />
        <UserMenu name={name} email={email} compact />
      </div>
    </header>
  );
}
