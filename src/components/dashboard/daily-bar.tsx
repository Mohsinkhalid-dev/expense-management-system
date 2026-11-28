"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DailyTotal } from "@/lib/queries/transactions";
import { MONTH_NAMES, monthRange, type Period } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";

export function DailyBar({ data, period }: { data: DailyTotal[]; period: Period }) {
  const { end } = monthRange(period);
  const days = Number(end.slice(8, 10));
  const byDate = new Map(data.map((d) => [d.date, d]));
  const rows = Array.from({ length: days }, (_, i) => {
    const day = i + 1;
    const iso = `${period.year}-${String(period.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return { day, iso, expenses: byDate.get(iso)?.expenses ?? 0 };
  });
  const hasData = rows.some((r) => r.expenses > 0);
  const max = Math.max(...rows.map((r) => r.expenses), 0);

  return (
    <Card className="gap-0 py-0">
      <CardHeader className="px-4 py-3 sm:px-5">
        <CardTitle className="text-sm font-semibold">Daily spending</CardTitle>
      </CardHeader>
      <CardContent className="px-2 pb-4 sm:px-4">
        {!hasData ? (
          <EmptyState title="Nothing spent yet this month" className="mx-2 py-8" />
        ) : (
          <figure className="h-56 w-full" role="img" aria-label={`Daily spending in ${MONTH_NAMES[period.month - 1]} ${period.year}: ${rows.filter((r) => r.expenses > 0).map((r) => `day ${r.day} ${formatMoney(r.expenses)}`).join(", ")}`}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="25%">
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="day"
                  tickLine={false}
                  axisLine={false}
                  interval={days > 20 ? 4 : 2}
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={44}
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickFormatter={(v: number) => formatMoney(v, { compact: true, symbol: false })}
                  domain={[0, max === 0 ? 1 : "auto"]}
                />
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.6 }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const p = payload[0].payload as (typeof rows)[number];
                    return (
                      <div className="rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
                        <div className="font-medium">Day {p.day}</div>
                        <div className="tabular-nums">{formatMoney(p.expenses)}</div>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="expenses" fill="var(--chart-1)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </figure>
        )}
        {hasData ? (
          <details className="mt-2 px-2 text-xs text-muted-foreground">
            <summary className="cursor-pointer select-none">View as table</summary>
            <table className="mt-2 w-full text-left tabular-nums">
              <thead>
                <tr>
                  <th className="py-1 font-medium">Day</th>
                  <th className="py-1 text-right font-medium">Spent</th>
                </tr>
              </thead>
              <tbody>
                {rows
                  .filter((r) => r.expenses > 0)
                  .map((r) => (
                    <tr key={r.day}>
                      <td className="py-0.5">{r.day}</td>
                      <td className="py-0.5 text-right">{formatMoney(r.expenses)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </details>
        ) : null}
      </CardContent>
    </Card>
  );
}
