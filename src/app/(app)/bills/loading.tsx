import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** Route skeleton (DESIGN §4.14): same shapes as the real page so nothing shifts on load. */
export default function BillsLoading() {
  return (
    <div className="space-y-6" aria-busy>
      <PageHeader
        title="Bills"
        description="Rent, internet and mobile bills."
        actions={
          <>
            <Skeleton className="h-9 w-[19rem] max-w-full" />
            <Skeleton className="h-8 w-24" />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Card key={i} className="gap-2 px-4 py-4">
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="size-8 rounded-lg" />
            </div>
            <Skeleton className="mt-2 h-7 w-32" />
            <Skeleton className="mt-2 h-3 w-24" />
          </Card>
        ))}
      </div>

      {["rent", "internet"].map((group) => (
        <div key={group} className="space-y-3">
          <div className="flex items-center justify-between">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 w-20" />
          </div>
          {/* Mobile: cards */}
          <div className="flex flex-col gap-3 md:hidden">
            {Array.from({ length: 2 }, (_, i) => (
              <Skeleton key={i} className="h-[88px] rounded-xl" />
            ))}
          </div>
          {/* Desktop: table */}
          <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
            <div className="flex h-10 items-center gap-6 bg-muted/50 px-4">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-3 w-16" />
              <Skeleton className="ml-auto h-3 w-20" />
            </div>
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="flex h-12 items-center gap-6 border-t px-4">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-16" />
                <Skeleton className="ml-auto h-4 w-20" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
