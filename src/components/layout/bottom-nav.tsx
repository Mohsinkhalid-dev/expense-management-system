"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { signOut } from "@/lib/actions/auth";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { BOTTOM_NAV_HREFS, NAV_ITEMS, isActivePath } from "./nav-items";

export function BottomNav() {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const primary = BOTTOM_NAV_HREFS.map((href) => NAV_ITEMS.find((i) => i.href === href)!);
  const secondary = NAV_ITEMS.filter((i) => !BOTTOM_NAV_HREFS.includes(i.href));
  const moreActive = secondary.some((i) => isActivePath(pathname, i.href));

  return (
    <>
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="grid h-14 grid-cols-5">
          {primary.map((item) => {
            const active = isActivePath(pathname, item.href);
            return (
              <li key={item.href} className="min-w-0">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium leading-3 active:bg-accent",
                    active ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  <item.icon className={cn("size-6", active && "text-brand")} aria-hidden strokeWidth={1.75} />
                  <span className="truncate">{item.shortLabel ?? item.label}</span>
                </Link>
              </li>
            );
          })}
          <li className="min-w-0">
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              className={cn(
                "flex h-full w-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium leading-3 active:bg-accent",
                moreActive ? "text-foreground" : "text-muted-foreground",
              )}
            >
              <MoreHorizontal className={cn("size-6", moreActive && "text-brand")} aria-hidden strokeWidth={1.75} />
              More
            </button>
          </li>
        </ul>
      </nav>

      <Drawer open={moreOpen} onOpenChange={setMoreOpen}>
        <DrawerContent className="pb-[max(1rem,env(safe-area-inset-bottom))]">
          <DrawerHeader className="text-left">
            <DrawerTitle className="text-base">More</DrawerTitle>
            <DrawerDescription className="sr-only">Other sections of the app</DrawerDescription>
          </DrawerHeader>
          <ul className="flex flex-col">
            {secondary.map((item) => {
              const active = isActivePath(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-13 items-center gap-3 px-4 text-sm font-medium active:bg-accent",
                      active ? "text-foreground" : "text-foreground/90",
                    )}
                  >
                    <item.icon className={cn("size-5", active && "text-brand")} aria-hidden strokeWidth={1.75} />
                    {item.label}
                  </Link>
                </li>
              );
            })}
            <li className="my-1 border-t" role="separator" />
            <li>
              <button
                type="button"
                onClick={() => void signOut()}
                className="flex h-13 w-full items-center gap-3 px-4 text-sm font-medium text-destructive active:bg-accent"
              >
                <LogOut className="size-5" aria-hidden strokeWidth={1.75} />
                Sign out
              </button>
            </li>
          </ul>
        </DrawerContent>
      </Drawer>
    </>
  );
}
