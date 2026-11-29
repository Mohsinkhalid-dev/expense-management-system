"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { settleLoanEarly } from "@/lib/actions/loans";
import { settleLoanSchema, type SettleLoanInput } from "@/lib/validations/loans";
import type { LoanDto } from "@/lib/queries/loans";
import { todayISO } from "@/lib/dates";
import { round2 } from "@/lib/money";
import { ResponsiveDialog } from "@/components/shared/responsive-dialog";
import { MoneyInput } from "@/components/shared/money-input";
import { Money } from "@/components/shared/money";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { applyFieldErrors } from "@/lib/forms";
import { loanDisplayName } from "./loan-helpers";

/** Pays off every remaining installment in one go; the amount defaults to the remaining balance. */
export function SettleLoanDialog({ open, onOpenChange, loan }: { open: boolean; onOpenChange: (open: boolean) => void; loan: LoanDto }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<SettleLoanInput>({
    resolver: zodResolver(settleLoanSchema),
    defaultValues: { id: loan.id, paidOn: todayISO(), amount: loan.remainingBalance, notes: "" },
  });

  useEffect(() => {
    if (!open) return;
    function resetForm() {
      form.reset({ id: loan.id, paidOn: todayISO(), amount: loan.remainingBalance, notes: "" });
    }
    resetForm();
  }, [open, loan, form]);

  const amount = useWatch({ control: form.control, name: "amount" });
  const diff = typeof amount === "number" && Number.isFinite(amount) ? round2(amount - loan.remainingBalance) : 0;

  function onSubmit(values: SettleLoanInput) {
    startTransition(async () => {
      const result = await settleLoanEarly(values);
      if (!result.ok) {
        applyFieldErrors(form, result.fieldErrors);
        toast.error(result.error);
        return;
      }
      toast.success("Loan settled — all installments marked paid");
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Settle loan early"
      description={loanDisplayName(loan)}
      footer={
        <div className="flex w-full gap-2 sm:justify-end">
          <Button type="button" variant="outline" className="flex-1 sm:flex-none" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <SubmitButton form="settle-loan-form" pending={pending} className="flex-1 sm:flex-none">
            Settle loan
          </SubmitButton>
        </div>
      }
    >
      <Form {...form}>
        <form id="settle-loan-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="rounded-lg border bg-muted/40 p-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Remaining balance</span>
              <Money value={loan.remainingBalance} tone="neutral" className="font-medium" />
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Installments left</span>
              <span className="tabular-nums">{loan.monthsRemaining}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Settlement amount</FormLabel>
                  <FormControl>
                    <MoneyInput value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} placeholder="0" autoFocus />
                  </FormControl>
                  <FormDescription>
                    {diff < 0 ? (
                      <>
                        Rebate of <Money value={-diff} tone="neutral" /> off the remaining balance.
                      </>
                    ) : diff > 0 ? (
                      <>
                        <Money value={diff} tone="neutral" /> more than the remaining balance (penalty / charges).
                      </>
                    ) : (
                      "The full remaining balance."
                    )}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="paidOn"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Settlement date</FormLabel>
                  <FormControl>
                    <Input type="date" max="2100-12-31" {...field} value={field.value ?? ""} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="notes"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Notes (optional)</FormLabel>
                <FormControl>
                  <Textarea rows={2} placeholder="e.g. Settled at branch, rebate applied" {...field} value={field.value ?? ""} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <p className="text-xs text-muted-foreground">
            All {loan.monthsRemaining} unpaid installments will be marked paid on this date, one expense of the settlement amount will be
            recorded, and the loan will close. You can reopen it by marking an installment unpaid.
          </p>
        </form>
      </Form>
    </ResponsiveDialog>
  );
}
