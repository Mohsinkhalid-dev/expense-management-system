"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV_ITEMS, isActivePath } from "./nav-items";
import { UserMenu } from "./user-menu";
import { RemindersBell } from "./reminders-bell";
import { AppCredits } from "./app-credits";

/**
 * Desktop sidebar. Icons only below lg; full labels at lg — unless the user collapsed it
 * (html[data-sidebar="collapsed"], see SidebarToggle), in which case lg also shows icons only.
 */
export function Sidebar({
  name,
  email,
  reminders,
}: {
  name: string;
  email: string;
  reminders: { overdue: number; dueSoon: number };
}) {
  const pathname = usePathname();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-16 flex-col border-r bg-sidebar text-sidebar-foreground transition-[width] duration-300 ease-in-out md:flex lg:w-60 collapsed:lg:w-16">
      <div className="flex flex-col items-center gap-1 px-2 pt-2 lg:flex-row lg:gap-2 lg:px-3 lg:pt-3 collapsed:lg:flex-col collapsed:lg:gap-1 collapsed:lg:px-2 collapsed:lg:pt-2">
        <span
          className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground"
          title="Expense Manager"
        >
          <Wallet className="size-4" aria-hidden />
        </span>
        <span className="hidden min-w-0 flex-1 truncate text-sm font-semibold tracking-tight lg:block collapsed:lg:hidden">
          Expense Manager
        </span>
        <RemindersBell
          overdue={reminders.overdue}
          dueSoon={reminders.dueSoon}
        />
      </div>
      <nav
        className="mt-2 flex-1 overflow-y-auto px-2 py-2 lg:px-3 collapsed:lg:px-2"
        aria-label="Main"
      >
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
                    "flex h-11 items-center justify-center gap-3 rounded-lg px-0 text-sm font-medium transition-[background-color,color,padding,height] duration-300 ease-in-out lg:h-10 lg:justify-start lg:px-3 collapsed:lg:h-11 collapsed:lg:justify-center collapsed:lg:px-0",
                    active
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                  )}
                >
                  <item.icon
                    className={cn("size-5 shrink-0", active && "text-brand")}
                    aria-hidden
                    strokeWidth={1.75}
                  />
                  <span className="hidden overflow-hidden whitespace-nowrap transition-[opacity,max-width,margin] duration-300 ease-in-out lg:inline lg:max-w-48 lg:opacity-100 collapsed:lg:-ml-3 collapsed:lg:max-w-0 collapsed:lg:opacity-0">
                    {item.label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="border-t p-2 lg:p-3 collapsed:lg:p-2">
        <div className="hidden lg:block collapsed:lg:hidden">
          <UserMenu name={name} email={email} align="start" />
        </div>
        <div className="flex justify-center lg:hidden collapsed:lg:flex">
          <UserMenu name={name} email={email} align="start" compact />
        </div>
        <AppCredits className="mt-3 hidden border-t pt-3 lg:block collapsed:lg:hidden" />
        <div className="mt-1 flex justify-center lg:hidden collapsed:lg:flex">
          <AppCredits variant="compact" />
        </div>
      </div>
    </aside>
  );
}
