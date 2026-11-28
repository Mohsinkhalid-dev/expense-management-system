"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { payInstallment } from "@/lib/actions/loans";
import { payInstallmentSchema, type PayInstallmentInput } from "@/lib/validations/loans";
import type { InstallmentDto } from "@/lib/queries/loans";
import { formatDate, todayISO } from "@/lib/dates";
import { ResponsiveDialog } from "@/components/shared/responsive-dialog";
import { MoneyInput } from "@/components/shared/money-input";
import { Money } from "@/components/shared/money";
import { StatusBadge } from "@/components/shared/status-badge";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { applyFieldErrors } from "@/lib/forms";

export function PayInstallmentDialog({
  installment,
  open,
  onOpenChange,
  onPaid,
}: {
  installment: InstallmentDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called after a successful payment, before the router refreshes. */
  onPaid?: (installment: InstallmentDto) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const form = useForm<PayInstallmentInput, unknown, PayInstallmentInput>({
    resolver: zodResolver(payInstallmentSchema),
    defaultValues: { id: "", paidOn: todayISO(), paidAmount: Number.NaN },
  });

  useEffect(() => {
    if (!open || !installment) return;
    form.reset({ id: installment.id, paidOn: todayISO(), paidAmount: installment.amount });
  }, [open, installment, form]);

  function onSubmit(values: PayInstallmentInput) {
    if (!installment) return;
    startTransition(async () => {
      const result = await payInstallment(values);
      if (!result.ok) {
        applyFieldErrors(form, result.fieldErrors);
        toast.error(result.error);
        return;
      }
      toast.success(`Installment #${installment.installmentNo} marked as paid`);
      onPaid?.(installment);
      onOpenChange(false);
      router.refresh();
    });
  }

  const paidAmount = useWatch({ control: form.control, name: "paidAmount" });
  const differs = installment && Number.isFinite(paidAmount) && paidAmount > 0 && paidAmount !== installment.amount;

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={installment ? `Pay installment #${installment.installmentNo}` : "Pay installment"}
      description="This records an expense in the Loan installment category."
      footer={
        <div className="flex w-full gap-2 sm:justify-end">
          <Button type="button" variant="outline" className="flex-1 sm:flex-none" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <SubmitButton form="pay-installment-form" pending={pending} className="flex-1 sm:flex-none">
            Mark paid
          </SubmitButton>
        </div>
      }
    >
      {installment ? (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-lg bg-muted px-3 py-2 text-sm">
          <span className="text-muted-foreground">
            Due {formatDate(installment.dueDate)} · <Money value={installment.amount} tone="neutral" className="font-medium text-foreground" />
          </span>
          <StatusBadge status={installment.derivedStatus} size="sm" />
        </div>
      ) : null}
      <Form {...form}>
        <form id="pay-installment-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField
            control={form.control}
            name="paidAmount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Paid amount</FormLabel>
                <FormControl>
                  <MoneyInput value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} placeholder="0" autoFocus />
                </FormControl>
                {differs ? (
                  <FormDescription className="text-warning">
                    Differs from the scheduled <Money value={installment.amount} tone="neutral" />. The remaining balance changes by what you actually paid.
                  </FormDescription>
                ) : null}
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="paidOn"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Paid on</FormLabel>
                <FormControl>
                  <Input type="date" max="2100-12-31" {...field} value={field.value ?? ""} />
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
