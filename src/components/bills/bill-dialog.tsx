"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, type DefaultValues } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { createBill, updateBill } from "@/lib/actions/bills";
import { billInputSchema, type BillInput, type BillValues } from "@/lib/validations/bills";
import type { BillDto, listBillCategories } from "@/lib/queries/bills";
import { MONTH_NAMES, currentPeriod, isValidISODate, periodFromISO, type Period } from "@/lib/dates";
import { ResponsiveDialog } from "@/components/shared/responsive-dialog";
import { MoneyInput } from "@/components/shared/money-input";
import { SubmitButton } from "@/components/shared/submit-button";
import { applyFieldErrors } from "@/lib/forms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

/** One option from `listBillCategories` (Hostel Rent, House Rent, Home Internet, Mobile Package …). */
export type BillCategoryOption = Awaited<ReturnType<typeof listBillCategories>>[number];

export function BillDialog({
  open,
  onOpenChange,
  categories,
  period,
  initial,
  defaultCategoryId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: BillCategoryOption[];
  /** Month the page is showing; new bills default to it. */
  period: Period;
  /** When set, the dialog edits this bill. */
  initial?: BillDto | null;
  defaultCategoryId?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const isEdit = Boolean(initial);

  const form = useForm<BillInput, unknown, BillValues>({
    resolver: zodResolver(billInputSchema),
    defaultValues: blankValues(period, defaultCategoryId ?? categories[0]?.id ?? ""),
  });

  const { month: periodMonth, year: periodYear } = period;
  const firstCategoryId = defaultCategoryId ?? categories[0]?.id ?? "";
  const resetKey = `${initial?.id ?? "new"}:${periodMonth}-${periodYear}:${firstCategoryId}`;
  useEffect(() => {
    if (!open) return;
    form.reset(initial ? fromBill(initial) : blankValues({ month: periodMonth, year: periodYear }, firstCategoryId));
    // Reset on open / record change only, not on every server re-render (see transaction-dialog).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, resetKey]);

  /** Keep "listed under" in step with the due date until the user picks a period themselves. */
  function syncPeriodToDueDate(value: string) {
    if (!isValidISODate(value)) return;
    const touched = form.getFieldState("periodMonth").isDirty || form.getFieldState("periodYear").isDirty;
    if (touched) return;
    const p = periodFromISO(value);
    form.setValue("periodMonth", p.month);
    form.setValue("periodYear", p.year);
  }

  function onSubmit(values: BillValues) {
    // US3.2 AC2 — a billing date after the due date is a field error, not a server round trip.
    if (values.billingDate && values.billingDate > values.dueDate) {
      form.setError("billingDate", { type: "validate", message: "Billing date can't be after the due date" });
      return;
    }
    startTransition(async () => {
      const result = initial ? await updateBill(initial.id, values) : await createBill(values);
      if (!result.ok) {
        applyFieldErrors(form, result.fieldErrors);
        toast.error(result.error);
        return;
      }
      toast.success(isEdit ? "Bill updated" : "Bill added");
      onOpenChange(false);
      router.refresh();
    });
  }

  const groups = groupCategories(categories);

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? "Edit bill" : "Add bill"}
      description={isEdit ? undefined : "Rent, internet or mobile bill. Amounts are in Pakistani Rupees."}
      className="sm:max-w-lg"
      footer={
        <div className="flex w-full gap-2 sm:justify-end">
          <Button type="button" variant="outline" className="flex-1 sm:flex-none" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <SubmitButton form="bill-form" pending={pending} className="flex-1 sm:flex-none">
            {isEdit ? "Save changes" : "Add bill"}
          </SubmitButton>
        </div>
      }
    >
      <Form {...form}>
        <form id="bill-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField
            control={form.control}
            name="title"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Title</FormLabel>
                <FormControl>
                  <Input placeholder="e.g. Hostel rent" autoFocus {...field} value={field.value ?? ""} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="categoryId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Category</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select a category" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {groups.map((g) =>
                      g.label ? (
                        <SelectGroup key={g.label}>
                          <SelectLabel>{g.label}</SelectLabel>
                          {g.items.map((o) => (
                            <SelectItem key={o.id} value={o.id}>
                              {o.name}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      ) : (
                        g.items.map((o) => (
                          <SelectItem key={o.id} value={o.id}>
                            {o.name}
                          </SelectItem>
                        ))
                      ),
                    )}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="provider"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Provider (optional)</FormLabel>
                <FormControl>
                  <Input placeholder="e.g. PTCL, Jazz, Al-Noor Hostel" {...field} value={field.value ?? ""} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="amount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Amount</FormLabel>
                <FormControl>
                  <MoneyInput value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} placeholder="0" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="billingDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Billing date (optional)</FormLabel>
                  <FormControl>
                    <Input type="date" max="2100-12-31" {...field} value={field.value ?? ""} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="dueDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Due date</FormLabel>
                  <FormControl>
                    <Input
                      type="date"
                      max="2100-12-31"
                      {...field}
                      value={field.value ?? ""}
                      onChange={(e) => {
                        field.onChange(e);
                        syncPeriodToDueDate(e.target.value);
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="periodMonth"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Listed under</FormLabel>
                  <Select value={String(field.value)} onValueChange={(v) => field.onChange(Number(v))}>
                    <FormControl>
                      <SelectTrigger className="w-full" aria-label="Month">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {MONTH_NAMES.map((name, i) => (
                        <SelectItem key={name} value={String(i + 1)}>
                          {name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="periodYear"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="invisible" aria-hidden>
                    Year
                  </FormLabel>
                  <Select value={String(field.value)} onValueChange={(v) => field.onChange(Number(v))}>
                    <FormControl>
                      <SelectTrigger className="w-full" aria-label="Year">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {yearOptions(field.value).map((y) => (
                        <SelectItem key={y} value={String(y)}>
                          {y}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <p className="col-span-2 -mt-2 text-xs text-muted-foreground">
              The month this bill appears in. Follows the due date unless you change it.
            </p>
          </div>
          <FormField
            control={form.control}
            name="isRecurring"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between gap-4 rounded-lg border p-3">
                <div className="space-y-0.5">
                  <FormLabel>Recurring</FormLabel>
                  <FormDescription>Included when copying bills to the next month.</FormDescription>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} aria-label="Recurring" />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="notes"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Notes (optional)</FormLabel>
                <FormControl>
                  <Textarea rows={2} {...field} value={field.value ?? ""} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </form>
      </Form>
    </ResponsiveDialog>
  );
}

/** Due date is left empty on purpose so the user picks it; zod reports "Enter a date". */
function blankValues(period: Period, categoryId: string): DefaultValues<BillInput> {
  return {
    categoryId,
    title: "",
    provider: "",
    amount: Number.NaN,
    billingDate: "",
    dueDate: undefined,
    periodMonth: period.month,
    periodYear: period.year,
    isRecurring: true,
    notes: "",
  };
}

function fromBill(bill: BillDto): BillInput {
  return {
    categoryId: bill.categoryId,
    title: bill.title,
    provider: bill.provider ?? "",
    amount: bill.amount,
    billingDate: bill.billingDate ?? "",
    dueDate: bill.dueDate,
    periodMonth: bill.periodMonth,
    periodYear: bill.periodYear,
    isRecurring: bill.isRecurring,
    notes: bill.notes ?? "",
  };
}

function groupCategories(categories: BillCategoryOption[]) {
  const map = new Map<string | undefined, BillCategoryOption[]>();
  for (const c of categories) {
    const list = map.get(c.group) ?? [];
    list.push(c);
    map.set(c.group, list);
  }
  return [...map.entries()].map(([label, items]) => ({ label, items }));
}

/** Same range as the MonthPicker (next year back to five years ago), always including the current value. */
function yearOptions(selected: number) {
  const now = currentPeriod();
  const years: number[] = [];
  for (let y = now.year + 1; y >= now.year - 5; y--) years.push(y);
  if (Number.isInteger(selected) && !years.includes(selected)) years.push(selected);
  return years.sort((a, b) => b - a);
}
