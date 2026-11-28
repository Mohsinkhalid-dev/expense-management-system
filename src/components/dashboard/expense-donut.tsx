"use client";

import Link from "next/link";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { CategoryTotal } from "@/lib/queries/transactions";
import { HATCHED_CATEGORY_SLUGS } from "@/lib/categories";
import { formatMoney } from "@/lib/money";
import type { Period } from "@/lib/dates";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";

function hrefFor(slug: string, period: Period) {
  const q = `month=${period.month}&year=${period.year}`;
  if (["food", "travel", "fuel", "other"].includes(slug)) return `/expenses?tab=${slug}&${q}`;
  if (slug === "rent" || slug === "utilities") return `/bills?${q}`;
  if (slug === "credit-card") return "/credit-cards";
  if (slug === "loan") return "/loans";
  if (slug === "committee") return "/committees";
  if (slug === "savings") return "/savings";
  return `/expenses?${q}`;
}

export function ExpenseDonut({ data, period, total }: { data: CategoryTotal[]; period: Period; total: number }) {
  const hatched = new Set<string>(HATCHED_CATEGORY_SLUGS);
  const rows = data.map((d) => ({
    ...d,
    fill: d.color ?? "var(--chart-other)",
    pct: total > 0 ? Math.round((d.total / total) * 100) : 0,
  }));

  return (
    <Card className="gap-0 py-0">
      <CardHeader className="px-4 py-3 sm:px-5">
        <CardTitle className="text-sm font-semibold">Expense breakdown</CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-4 sm:px-5">
        {rows.length === 0 ? (
          <EmptyState title="No expenses yet" description="Add expenses, pay a bill or record a card payment to see the breakdown." className="py-8" />
        ) : (
          <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-[200px_minmax(0,1fr)]">
            <figure className="relative mx-auto h-48 w-48" role="img" aria-label={`Expense breakdown: ${rows.map((r) => `${r.name} ${formatMoney(r.total)} (${r.pct}%)`).join(", ")}`}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <defs>
                    {rows
                      .filter((r) => hatched.has(r.slug))
                      .map((r) => (
                        <pattern key={r.slug} id={`hatch-${r.slug}`} patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
                          <rect width="6" height="6" fill={r.fill} />
                          <line x1="0" y1="0" x2="0" y2="6" stroke="var(--card)" strokeWidth="2" />
                        </pattern>
                      ))}
                  </defs>
                  <Pie
                    data={rows}
                    dataKey="total"
                    nameKey="name"
                    innerRadius={56}
                    outerRadius={88}
                    paddingAngle={2}
                    stroke="var(--card)"
                    strokeWidth={2}
                    isAnimationActive={false}
                  >
                    {rows.map((r) => (
                      <Cell key={r.categoryId} fill={hatched.has(r.slug) ? `url(#hatch-${r.slug})` : r.fill} />
                    ))}
                  </Pie>
                  <Tooltip
                    cursor={false}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const p = payload[0].payload as (typeof rows)[number];
                      return (
                        <div className="rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
                          <div className="font-medium">{p.name}</div>
                          <div className="tabular-nums">
                            {formatMoney(p.total)} · {p.pct}%
                          </div>
                        </div>
                      );
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center" aria-hidden>
                <span className="text-[11px] text-muted-foreground">Total</span>
                <span className="text-base font-semibold tabular-nums tracking-tight">{formatMoney(total, { compact: total >= 1_000_000 })}</span>
              </div>
            </figure>
            <ul className="flex min-w-0 flex-col divide-y text-sm">
              {rows.map((r) => (
                <li key={r.categoryId}>
                  <Link href={hrefFor(r.slug, period)} className="flex min-h-11 items-center gap-2 py-2 hover:text-foreground">
                    <span
                      className="size-2.5 shrink-0 rounded-sm"
                      style={{
                        background: hatched.has(r.slug)
                          ? `repeating-linear-gradient(45deg, ${r.fill} 0 2px, var(--card) 2px 4px)`
                          : r.fill,
                      }}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1 truncate">{r.name}</span>
                    <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">{r.pct}%</span>
                    <span className="w-24 text-right font-medium tabular-nums">{formatMoney(r.total)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
