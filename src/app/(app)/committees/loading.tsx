import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Route skeleton: shapes match the summary tiles and committee cards so nothing shifts on load. */
export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true">
      <PageHeader title="Committees" description="Monthly contributions and payouts." />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Card key={i} className={cn("gap-0 px-4 py-4", i === 0 && "col-span-2 sm:col-span-1")}>
            <Skeleton className="h-4 w-20" />
            <Skeleton className="mt-2 h-7 w-32" />
            <Skeleton className="mt-2 h-3 w-24" />
          </Card>
        ))}
      </div>

      <div className="space-y-4">
        {[0, 1].map((i) => (
          <Card key={i} className="gap-0 px-4 py-4 md:px-5 md:py-5">
            <div className="flex items-start gap-3">
              <Skeleton className="size-10 rounded-lg" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-56" />
              </div>
              <Skeleton className="size-8 rounded-lg" />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
              {[0, 1, 2, 3].map((j) => (
                <div key={j} className="space-y-2">
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="h-3 w-20" />
                </div>
              ))}
            </div>
            <Skeleton className="mt-4 h-2 w-full rounded-full" />
            <div className="mt-4 flex justify-end">
              <Skeleton className="h-8 w-full sm:w-28" />
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
