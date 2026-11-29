import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/page-header";

export default function AlertsLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading payments">
      <PageHeader
        title="Upcoming payments & alerts"
        description="Everything unpaid that is overdue or due in the next 30 days."
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
      </div>
      <Skeleton className="h-96 rounded-xl" />
    </div>
  );
}
