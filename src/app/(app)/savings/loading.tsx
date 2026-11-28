import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** First-paint skeleton shaped like the real page (DESIGN §4.14); the header stays real. */
export default function SavingsLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading savings">
      <PageHeader title="Savings" description="Goals and contributions." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Card key={i} className="gap-2 px-4 py-4">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-7 w-32" />
            <Skeleton className="h-3 w-24" />
          </Card>
        ))}
      </div>
      <div className="space-y-3">
        <Skeleton className="h-5 w-16" />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-[180px] rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
