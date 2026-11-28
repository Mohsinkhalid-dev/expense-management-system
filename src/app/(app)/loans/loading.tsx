import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function LoansLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading loans">
      <PageHeader title="Loans" description="Bank and personal loans with their EMI schedules." />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Card key={i} className={i === 0 ? "col-span-2 gap-2 px-4 py-4 sm:col-span-1" : "gap-2 px-4 py-4"}>
            <Skeleton className="h-4 w-20" />
            <Skeleton className="mt-2 h-7 w-32" />
            <Skeleton className="mt-2 h-3 w-24" />
          </Card>
        ))}
      </div>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <li key={i}>
            <Skeleton className="h-[180px] rounded-xl" />
          </li>
        ))}
      </ul>
    </div>
  );
}
