import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-3 md:flex-row md:flex-wrap md:items-start md:justify-between", className)}>
      <div className="min-w-0 md:flex-1 md:basis-56">
        <h1 className="text-xl font-semibold tracking-tight md:text-2xl">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? (
        // Below md the actions sit on their own full-width row: a lone action (the month picker
        // on /dashboard) centres, otherwise the last one — always the primary "Add …" button —
        // goes to the right end of its row, even when it has wrapped onto a line of its own.
        <div className="flex flex-wrap items-center gap-2 max-md:has-[>:only-child]:justify-center max-md:[&>:last-child:not(:only-child)]:ml-auto">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
