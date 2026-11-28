import * as React from "react";
import { cn } from "@/lib/utils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export type Column<T> = {
  key: string;
  header: React.ReactNode;
  cell: (row: T) => React.ReactNode;
  /** Text alignment for the desktop cell. */
  align?: "left" | "right" | "center";
  className?: string;
  /** Hide this column below lg (desktop still shows the card version). */
  hideBelowLg?: boolean;
};

/**
 * Table on ≥ md, stacked cards below. The caller supplies `renderCard` for the mobile
 * layout so every list reads naturally on a 380px phone.
 */
export function ResponsiveTable<T>({
  rows,
  columns,
  rowKey,
  renderCard,
  empty,
  className,
  onRowClick,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  renderCard: (row: T) => React.ReactNode;
  empty?: React.ReactNode;
  className?: string;
  onRowClick?: (row: T) => void;
}) {
  if (rows.length === 0) return <>{empty ?? null}</>;

  return (
    <div className={cn("w-full", className)}>
      {/* Mobile: cards */}
      <ul className="flex flex-col gap-3 md:hidden">
        {rows.map((row) => (
          <li key={rowKey(row)}>{renderCard(row)}</li>
        ))}
      </ul>
      {/* Desktop: table */}
      <div className="hidden overflow-x-auto rounded-xl border bg-card md:block">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((c) => (
                <TableHead
                  key={c.key}
                  className={cn(
                    c.align === "right" && "text-right",
                    c.align === "center" && "text-center",
                    c.hideBelowLg && "hidden lg:table-cell",
                    c.className,
                  )}
                >
                  {c.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={rowKey(row)}
                className={cn(onRowClick && "cursor-pointer")}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
              >
                {columns.map((c) => (
                  <TableCell
                    key={c.key}
                    className={cn(
                      c.align === "right" && "text-right tabular-nums",
                      c.align === "center" && "text-center",
                      c.hideBelowLg && "hidden lg:table-cell",
                      c.className,
                    )}
                  >
                    {c.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

/** Simple card shell used by renderCard implementations for a consistent mobile look. */
export function RowCard({
  children,
  className,
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border bg-card p-4 text-card-foreground shadow-xs",
        onClick && "cursor-pointer active:bg-accent/60",
        className,
      )}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      {children}
    </div>
  );
}
