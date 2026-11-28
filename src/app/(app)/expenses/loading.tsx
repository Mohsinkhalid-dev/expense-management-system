import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/page-header";

export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading expenses">
      <PageHeader title="Expenses" actions={<Skeleton className="h-9 w-72" />} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
      </div>
      <div className="flex flex-col gap-3 md:hidden">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <Skeleton className="hidden h-80 rounded-xl md:block" />
    </div>
  );
}
