"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV_ITEMS, isActivePath } from "./nav-items";
import { UserMenu } from "./user-menu";
import { RemindersBell } from "./reminders-bell";

export function Sidebar({ name, email, reminders }: { name: string; email: string; reminders: { overdue: number; dueSoon: number } }) {
  const pathname = usePathname();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-16 flex-col border-r bg-sidebar text-sidebar-foreground md:flex lg:w-60">
      <div className="flex h-16 flex-col items-center justify-center gap-1 px-2 lg:h-16 lg:flex-row lg:gap-2.5 lg:px-4">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground" title="Expense Manager">
          <Wallet className="size-4" aria-hidden />
        </span>
        <span className="hidden flex-1 text-sm font-semibold tracking-tight lg:block">Expense Manager</span>
        <span className="hidden lg:block">
          <RemindersBell overdue={reminders.overdue} dueSoon={reminders.dueSoon} />
        </span>
      </div>
      <div className="flex justify-center pb-1 lg:hidden">
        <RemindersBell overdue={reminders.overdue} dueSoon={reminders.dueSoon} />
      </div>
      <nav className="flex-1 overflow-y-auto px-2 py-2 lg:px-3" aria-label="Main">
        <ul className="flex flex-col gap-0.5">
          {NAV_ITEMS.map((item) => {
            const active = isActivePath(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  aria-label={item.label}
                  title={item.label}
                  className={cn(
                    "flex h-11 items-center justify-center gap-3 rounded-lg px-0 text-sm font-medium transition-colors lg:h-10 lg:justify-start lg:px-3",
                    active
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                  )}
                >
                  <item.icon className={cn("size-5 shrink-0", active && "text-brand")} aria-hidden strokeWidth={1.75} />
                  <span className="hidden lg:inline">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="border-t p-2 lg:p-3">
        <div className="hidden lg:block">
          <UserMenu name={name} email={email} align="start" />
        </div>
        <div className="flex justify-center lg:hidden">
          <UserMenu name={name} email={email} align="start" compact />
        </div>
      </div>
    </aside>
  );
}
