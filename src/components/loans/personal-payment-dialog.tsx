"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { recordPersonalPayment } from "@/lib/actions/loans";
import {
  settleLoanSchema,
  type SettleLoanInput,
} from "@/lib/validations/loans";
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
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { applyFieldErrors } from "@/lib/forms";

/** Records one repayment on a friend (personal) loan: a date and an amount. */
export function PersonalPaymentDialog({
  open,
  onOpenChange,
  loan,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loan: LoanDto;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<SettleLoanInput>({
    resolver: zodResolver(settleLoanSchema),
    defaultValues: {
      id: loan.id,
      paidOn: todayISO(),
      amount: Number.NaN,
      notes: "",
    },
  });

  useEffect(() => {
    if (!open) return;
    function resetForm() {
      form.reset({
        id: loan.id,
        paidOn: todayISO(),
        amount: Number.NaN,
        notes: "",
      });
    }
    resetForm();
  }, [open, loan, form]);

  const amount = useWatch({ control: form.control, name: "amount" });
  const after =
    typeof amount === "number" && Number.isFinite(amount)
      ? Math.max(0, round2(loan.remainingBalance - amount))
      : loan.remainingBalance;

  function onSubmit(values: SettleLoanInput) {
    startTransition(async () => {
      const result = await recordPersonalPayment(values);
      if (!result.ok) {
        applyFieldErrors(form, result.fieldErrors);
        toast.error(result.error);
        return;
      }
      toast.success(
        after === 0
          ? "Payment recorded — loan fully repaid"
          : "Payment recorded",
      );
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Record a payment"
      description={`To ${loan.lenderName}`}
      footer={
        <div className="flex w-full gap-2 sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="flex-1 sm:flex-none"
            onClick={() => onOpenChange(false)}
            disabled={pending}
          >
            Cancel
          </Button>
          <SubmitButton
            form="personal-payment-form"
            pending={pending}
            className="flex-1 sm:flex-none"
          >
            Record payment
          </SubmitButton>
        </div>
      }
    >
      <Form {...form}>
        <form
          id="personal-payment-form"
          onSubmit={form.handleSubmit(onSubmit)}
          className="space-y-4"
          noValidate
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Amount paid</FormLabel>
                  <FormControl>
                    <MoneyInput
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      ref={field.ref}
                      placeholder="0"
                      autoFocus
                    />
                  </FormControl>
                  <FormDescription>
                    Remaining after this: <Money value={after} tone="neutral" />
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
                  <FormLabel>Date paid</FormLabel>
                  <FormControl>
                    <Input
                      type="date"
                      max="2100-12-31"
                      {...field}
                      value={field.value ?? ""}
                    />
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
                  <Textarea
                    rows={2}
                    placeholder="e.g. Cash, handed over at office"
                    {...field}
                    value={field.value ?? ""}
                  />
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
