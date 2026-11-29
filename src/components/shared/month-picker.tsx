"use client";

import { useCallback, useTransition } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useProgressRouter } from "@/components/layout/navigation-progress";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SearchableSelect } from "@/components/shared/searchable-select";
import {
  MONTH_NAMES,
  currentPeriod,
  shiftPeriod,
  type Period,
} from "@/lib/dates";
import { cn } from "@/lib/utils";

/** Month/year filter bound to ?month=&year= in the URL. */
export function MonthPicker({
  period,
  className,
}: {
  period: Period;
  className?: string;
}) {
  const router = useProgressRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const go = useCallback(
    (p: Period) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("month", String(p.month));
      params.set("year", String(p.year));
      startTransition(() =>
        router.push(`${pathname}?${params.toString()}`, { scroll: false }),
      );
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
    <div
      className={cn(
        "flex items-center gap-1",
        pending && "opacity-70",
        className,
      )}
    >
      <Button
        variant="outline"
        size="icon"
        className="size-9"
        aria-label="Previous month"
        onClick={() => go(shiftPeriod(period, -1))}
      >
        <ChevronLeft className="size-4" />
      </Button>
      <SearchableSelect
        value={String(period.month)}
        onValueChange={(v) => go({ ...period, month: Number(v) })}
        className="h-9 w-[7.5rem]"
        aria-label="Month"
        searchPlaceholder="Search months…"
        options={MONTH_NAMES.map((name, i) => ({
          value: String(i + 1),
          label: name,
        }))}
      />
      <SearchableSelect
        value={String(period.year)}
        onValueChange={(v) => go({ ...period, year: Number(v) })}
        className="h-9 w-[5.5rem]"
        aria-label="Year"
        searchPlaceholder="Type a year…"
        options={years.map((y) => ({ value: String(y), label: String(y) }))}
      />
      <Button
        variant="outline"
        size="icon"
        className="size-9"
        aria-label="Next month"
        onClick={() => go(shiftPeriod(period, 1))}
      >
        <ChevronRight className="size-4" />
      </Button>
      {!isCurrent ? (
        <Button
          variant="ghost"
          size="sm"
          className="h-9"
          onClick={() => go(now)}
        >
          Today
        </Button>
      ) : null}
    </div>
  );
}
