"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { payBill, unpayBill } from "@/lib/actions/bills";
import { payBillSchema, type PayBillInput } from "@/lib/validations/bills";
import type { BillDto } from "@/lib/queries/bills";
import { formatDate, todayISO } from "@/lib/dates";
import { ResponsiveDialog } from "@/components/shared/responsive-dialog";
import { MoneyInput } from "@/components/shared/money-input";
import { Money } from "@/components/shared/money";
import { SubmitButton } from "@/components/shared/submit-button";
import { applyFieldErrors } from "@/lib/forms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

/** payBillSchema has no transforms, so input and output are the same shape. */
type PayBillValues = Parameters<typeof payBill>[0];

export function PayBillDialog({
  bill,
  open,
  onOpenChange,
}: {
  bill: BillDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const form = useForm<PayBillInput, unknown, PayBillValues>({
    resolver: zodResolver(payBillSchema),
    defaultValues: { id: "", paidOn: todayISO(), paidAmount: Number.NaN },
  });

  useEffect(() => {
    if (!open || !bill) return;
    form.reset({ id: bill.id, paidOn: todayISO(), paidAmount: bill.amount });
  }, [open, bill, form]);

  function undo(id: string) {
    startTransition(async () => {
      const result = await unpayBill(id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Payment undone");
      router.refresh();
    });
  }

  function onSubmit(values: PayBillValues) {
    startTransition(async () => {
      const result = await payBill(values);
      if (!result.ok) {
        applyFieldErrors(form, result.fieldErrors);
        toast.error(result.error);
        return;
      }
      toast.success("Bill marked as paid", { action: { label: "Undo", onClick: () => undo(values.id) } });
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Mark as paid"
      description={bill ? `Records an expense in ${bill.categoryName} for the amount you paid.` : undefined}
      footer={
        <div className="flex w-full gap-2 sm:justify-end">
          <Button type="button" variant="outline" className="flex-1 sm:flex-none" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <SubmitButton form="pay-bill-form" pending={pending} className="flex-1 sm:flex-none">
            Mark paid
          </SubmitButton>
        </div>
      }
    >
      {bill ? (
        <div className="mb-4 rounded-md bg-muted p-3 text-sm">
          <p className="truncate font-medium">
            {bill.title}
            {bill.provider ? <span className="font-normal text-muted-foreground"> · {bill.provider}</span> : null}
          </p>
          <p className="mt-0.5 text-muted-foreground">
            <Money value={bill.amount} tone="neutral" /> · due {formatDate(bill.dueDate)}
          </p>
        </div>
      ) : null}
      <Form {...form}>
        <form id="pay-bill-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField
            control={form.control}
            name="paidAmount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Paid amount</FormLabel>
                <FormControl>
                  <MoneyInput value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} placeholder="0" autoFocus />
                </FormControl>
                <FormDescription>Change this if you paid a different amount, e.g. after a discount.</FormDescription>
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
