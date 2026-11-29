"use client";

import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type Mode = "system" | "light" | "dark";

const STORAGE_KEY = "ems:theme-mode";

const OPTIONS: { value: Mode; label: string; icon: LucideIcon }[] = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

function resolve(mode: Mode): "light" | "dark" {
  if (mode !== "system") return mode;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

/** Mirrors the inline script in src/app/layout.tsx so a live change behaves the same as a reload. */
function apply(mode: Mode) {
  const resolved = resolve(mode);
  const root = document.documentElement;
  root.setAttribute("data-theme", resolved);
  root.setAttribute("data-theme-mode", mode);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", resolved === "dark" ? "#09090b" : "#fafafa");
}

/** Appearance card for Settings: System follows the OS; Light/Dark force a choice on this device. */
export function ThemeToggle() {
  // Starts as "system" to match the server-rendered markup, then corrects from localStorage
  // right after mount (same pattern as BankLogo / RemindersBell — avoids a hydration mismatch).
  const [mode, setMode] = useState<Mode>("system");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Wrapped in a named function (matches the pattern in src/hooks/use-media-query.ts): this is
    // a genuine one-time sync with an external system (localStorage) on mount, not a reaction to
    // a changed prop — it must run post-mount since it is unavailable during SSR.
    const readStoredMode = () => {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      setMode(stored === "light" || stored === "dark" ? stored : "system");
      setMounted(true);
    };
    readStoredMode();

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystemChange = () => {
      const current = window.localStorage.getItem(STORAGE_KEY);
      if (current !== "light" && current !== "dark") apply("system");
    };
    media.addEventListener("change", onSystemChange);
    return () => media.removeEventListener("change", onSystemChange);
  }, []);

  function choose(next: Mode) {
    setMode(next);
    window.localStorage.setItem(STORAGE_KEY, next);
    apply(next);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Appearance</CardTitle>
        <CardDescription>
          Choose how Expense Manager looks on this device.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div
          role="radiogroup"
          aria-label="Theme"
          className="inline-flex flex-wrap gap-1 rounded-lg bg-muted p-1"
        >
          {OPTIONS.map(({ value, label, icon: Icon }) => {
            const active = mounted && mode === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => choose(value)}
                className={cn(
                  "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-4" aria-hidden />
                {label}
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
