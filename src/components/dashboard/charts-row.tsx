"use client";

import dynamic from "next/dynamic";
import type { CategoryTotal, DailyTotal } from "@/lib/queries/transactions";
import type { Period } from "@/lib/dates";
import { Skeleton } from "@/components/ui/skeleton";

const chartSkeleton = () => <Skeleton className="h-72 rounded-xl" />;

// recharts is ~450 KB of client JS. Loading it on demand keeps it out of the dashboard's first
// paint and hydration; the charts cannot render on the server anyway (ResponsiveContainer
// measures the DOM), so ssr:false gives up nothing.
const DailyBar = dynamic(() => import("./daily-bar").then((m) => m.DailyBar), { ssr: false, loading: chartSkeleton });
const ExpenseDonut = dynamic(() => import("./expense-donut").then((m) => m.ExpenseDonut), { ssr: false, loading: chartSkeleton });

export function ChartsRow({
  daily,
  breakdown,
  period,
  total,
}: {
  daily: DailyTotal[];
  breakdown: CategoryTotal[];
  period: Period;
  total: number;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <DailyBar data={daily} period={period} />
      <ExpenseDonut data={breakdown} period={period} total={total} />
    </div>
  );
}
