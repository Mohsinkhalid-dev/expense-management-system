"use client";

import { useCallback, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MONTH_NAMES, currentPeriod, shiftPeriod, type Period } from "@/lib/dates";
import { cn } from "@/lib/utils";

/** Month/year filter bound to ?month=&year= in the URL. */
export function MonthPicker({ period, className }: { period: Period; className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const go = useCallback(
    (p: Period) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("month", String(p.month));
      params.set("year", String(p.year));
      startTransition(() => router.push(`${pathname}?${params.toString()}`, { scroll: false }));
    },
    [pathname, router, searchParams],
  );

  const now = currentPeriod();
  const years: number[] = [];
  for (let y = now.year + 1; y >= now.year - 5; y--) years.push(y);
  if (!years.includes(period.year)) years.push(period.year);
  years.sort((a, b) => b - a);

  const isCurrent = period.month === now.month && period.year === now.year;

  return (
    <div className={cn("flex items-center gap-1", pending && "opacity-70", className)}>
      <Button variant="outline" size="icon" className="size-9" aria-label="Previous month" onClick={() => go(shiftPeriod(period, -1))}>
        <ChevronLeft className="size-4" />
      </Button>
      <Select value={String(period.month)} onValueChange={(v) => go({ ...period, month: Number(v) })}>
        <SelectTrigger className="h-9 w-[7.5rem]" aria-label="Month">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {MONTH_NAMES.map((name, i) => (
            <SelectItem key={name} value={String(i + 1)}>
              {name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={String(period.year)} onValueChange={(v) => go({ ...period, year: Number(v) })}>
        <SelectTrigger className="h-9 w-[5.5rem]" aria-label="Year">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {years.map((y) => (
            <SelectItem key={y} value={String(y)}>
              {y}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button variant="outline" size="icon" className="size-9" aria-label="Next month" onClick={() => go(shiftPeriod(period, 1))}>
        <ChevronRight className="size-4" />
      </Button>
      {!isCurrent ? (
        <Button variant="ghost" size="sm" className="h-9" onClick={() => go(now)}>
          Today
        </Button>
      ) : null}
    </div>
  );
}
