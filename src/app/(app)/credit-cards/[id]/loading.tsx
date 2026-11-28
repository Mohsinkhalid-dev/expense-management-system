import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** Route skeleton for the card detail page: header, two KPI rows, tabs and a table. */
export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading card details">
      <div className="space-y-3">
        <Link href="/credit-cards" className="inline-flex items-center gap-1 text-sm text-muted-foreground">
          <ArrowLeft className="size-4" aria-hidden />
          Credit cards
        </Link>
        <div className="flex items-center gap-3">
          <Skeleton className="size-10 rounded-lg" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-3 w-56" />
          </div>
        </div>
      </div>
      {Array.from({ length: 2 }, (_, row) => (
        <div key={row} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Card key={i} className="gap-2 px-4 py-4">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="mt-2 h-7 w-32" />
              <Skeleton className="mt-2 h-3 w-24" />
            </Card>
          ))}
        </div>
      ))}
      <div className="space-y-4">
        <div className="flex gap-4 border-b pb-2">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-5 w-24" />
        </div>
        <ul className="flex flex-col gap-3 md:hidden">
          {Array.from({ length: 4 }, (_, i) => (
            <li key={i}>
              <Skeleton className="h-[88px] rounded-xl" />
            </li>
          ))}
        </ul>
        <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
          <Skeleton className="h-10 rounded-none" />
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex h-12 items-center gap-6 border-t px-4">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-4 w-20" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
