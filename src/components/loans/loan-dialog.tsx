"use client";

import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { toast } from "sonner";
import { createLoan, updateLoan } from "@/lib/actions/loans";
import { LOAN_TYPES, LOAN_TYPE_LABEL, loanInputSchema, type LoanInput, type LoanValues } from "@/lib/validations/loans";
import type { LoanDto } from "@/lib/queries/loans";
import { addMonthsClamped, formatDate, isValidISODate, todayISO } from "@/lib/dates";
import { round2 } from "@/lib/money";
import { ResponsiveDialog } from "@/components/shared/responsive-dialog";
import { MoneyInput } from "@/components/shared/money-input";
import { NumberInput } from "@/components/shared/number-input";
import { Money } from "@/components/shared/money";
import { SubmitButton } from "@/components/shared/submit-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { applyFieldErrors } from "@/lib/forms";

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

export function LoanDialog({
  open,
  onOpenChange,
  initial,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When set, the dialog edits this loan. */
  initial?: LoanDto | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const isEdit = Boolean(initial);
  // Total payable mirrors the principal until the user edits it by hand.
  const payableTouched = useRef(false);

  const form = useForm<LoanInput, unknown, LoanValues>({
    resolver: zodResolver(loanInputSchema),
    defaultValues: blankValues(),
  });

  useEffect(() => {
    if (!open) return;
    payableTouched.current = initial ? initial.totalPayable !== initial.principalAmount : false;
    form.reset(initial ? toInput(initial) : blankValues());
  }, [open, initial, form]);

  function onSubmit(values: LoanValues) {
    startTransition(async () => {
      const result = initial ? await updateLoan(initial.id, values) : await createLoan(values);
      if (!result.ok) {
        applyFieldErrors(form, result.fieldErrors);
        toast.error(result.error);
        return;
      }
      toast.success(isEdit ? "Loan updated" : "Loan added");
      onOpenChange(false);
      router.refresh();
    });
  }

  const [totalPayable, installmentAmount, totalInstallments, startDate, installmentDay] = useWatch({
    control: form.control,
    name: ["totalPayable", "installmentAmount", "totalInstallments", "startDate", "installmentDay"],
  });
  const preview = previewSchedule({
    payable: totalPayable,
    installment: installmentAmount,
    count: totalInstallments,
    startDate,
    day: installmentDay,
  });

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? "Edit loan" : "Add loan"}
      description={isEdit ? undefined : "Amounts are in Pakistani Rupees. Installments are due monthly."}
      className="sm:max-w-lg"
      footer={
        <div className="flex w-full gap-2 sm:justify-end">
          <Button type="button" variant="outline" className="flex-1 sm:flex-none" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <SubmitButton form="loan-form" pending={pending} className="flex-1 sm:flex-none">
            {isEdit ? "Save changes" : "Add loan"}
          </SubmitButton>
        </div>
      }
    >
      <Form {...form}>
        <form id="loan-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {isEdit ? (
            <Alert>
              <Info aria-hidden />
              <AlertDescription>
                Changing the total payable, installment amount, day, start date or count regenerates the unpaid installments. Paid ones are
                kept.
              </AlertDescription>
            </Alert>
          ) : null}

          <FormField
            control={form.control}
            name="lenderName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Lender name</FormLabel>
                <FormControl>
                  <Input placeholder="e.g. Sample Bank" autoComplete="organization" {...field} value={field.value ?? ""} autoFocus />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="loanType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Loan type</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select a type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {LOAN_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {LOAN_TYPE_LABEL[t]}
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
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Title (optional)</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Bike loan" {...field} value={field.value ?? ""} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="principalAmount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Principal amount</FormLabel>
                  <FormControl>
                    <MoneyInput
                      value={field.value}
                      onChange={(v) => {
                        field.onChange(v);
                        if (!payableTouched.current) {
                          form.setValue("totalPayable", v, { shouldValidate: form.formState.isSubmitted });
                        }
                      }}
                      onBlur={field.onBlur}
                      ref={field.ref}
                      placeholder="0"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="totalPayable"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Total payable</FormLabel>
                  <FormControl>
                    <MoneyInput
                      value={field.value}
                      onChange={(v) => {
                        payableTouched.current = true;
                        field.onChange(v);
                      }}
                      onBlur={field.onBlur}
                      ref={field.ref}
                      placeholder="0"
                    />
                  </FormControl>
                  <FormDescription>Total you will repay including markup.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="installmentAmount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Installment amount</FormLabel>
                  <FormControl>
                    <MoneyInput value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} placeholder="0" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="totalInstallments"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Total installments (optional)</FormLabel>
                  <FormControl>
                    <NumberInput min={1} max={600} step={1} value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} placeholder="Auto" />
                  </FormControl>
                  <FormDescription>Leave blank to calculate from total ÷ installment.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="installmentDay"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Installment day</FormLabel>
                  <Select
                    value={typeof field.value === "number" && Number.isFinite(field.value) ? String(field.value) : ""}
                    onValueChange={(v) => field.onChange(Number(v))}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Day of month" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {DAYS.map((d) => (
                        <SelectItem key={d} value={String(d)}>
                          {d}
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
              name="startDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Start date</FormLabel>
                  <FormControl>
                    <Input type="date" max="2100-12-31" {...field} value={field.value ?? ""} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <SchedulePreview preview={preview} />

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

function blankValues(): LoanInput {
  return {
    lenderName: "",
    loanType: "bank",
    title: "",
    principalAmount: Number.NaN,
    totalPayable: Number.NaN,
    installmentAmount: Number.NaN,
    installmentDay: Number.NaN,
    startDate: todayISO(),
    totalInstallments: Number.NaN,
    notes: "",
  };
}

function toInput(loan: LoanDto): LoanInput {
  return {
    lenderName: loan.lenderName,
    loanType: loan.loanType,
    title: loan.title ?? "",
    principalAmount: loan.principalAmount,
    totalPayable: loan.totalPayable,
    installmentAmount: loan.installmentAmount,
    installmentDay: loan.installmentDay,
    startDate: loan.startDate,
    totalInstallments: loan.totalInstallments,
    notes: loan.notes ?? "",
  };
}

type Preview = { count: number; regular: number; last: number; lastDue: string } | { error: string } | null;

/** Mirrors `buildSchedule` in the loans action so the user sees what will be generated. */
function previewSchedule(v: {
  payable: number | undefined;
  installment: number | undefined;
  count: number | null | undefined;
  startDate: string | undefined;
  day: number | undefined;
}): Preview {
  const payable = Number(v.payable);
  const installment = Number(v.installment);
  const day = Number(v.day);
  if (!(payable > 0) || !(installment > 0) || !(day >= 1 && day <= 31) || !v.startDate || !isValidISODate(v.startDate)) return null;
  if (installment > payable) return { error: "Installment cannot exceed the total payable." };
  const explicit = typeof v.count === "number" && Number.isFinite(v.count) && v.count >= 1 ? Math.floor(v.count) : null;
  const count = explicit ?? Math.max(1, Math.ceil(payable / installment));
  const regular = round2(installment);
  const last = round2(payable - regular * (count - 1));
  if (last <= 0) return { error: "Installment × number of installments exceeds the total payable. Reduce one of them." };
  const rollover = addMonthsClamped(v.startDate, 0, day) < v.startDate ? 1 : 0;
  return { count, regular, last, lastDue: addMonthsClamped(v.startDate, rollover + count - 1, day) };
}

function SchedulePreview({ preview }: { preview: Preview }) {
  if (!preview) {
    return <p className="text-xs text-muted-foreground">Enter the total payable, installment amount, day and start date to preview the schedule.</p>;
  }
  if ("error" in preview) {
    return (
      <p className="text-xs text-warning" role="status">
        {preview.error}
      </p>
    );
  }
  return (
    <p className="text-sm text-muted-foreground">
      {preview.count} {preview.count === 1 ? "installment" : "installments"} of <Money value={preview.regular} tone="neutral" />
      {preview.last !== preview.regular ? (
        <>
          {" "}
          · last <Money value={preview.last} tone="neutral" />
        </>
      ) : null}{" "}
      · last due {formatDate(preview.lastDue)}
    </p>
  );
}
