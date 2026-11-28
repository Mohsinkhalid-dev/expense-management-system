"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { payCommitteePayment, unpayCommitteePayment } from "@/lib/actions/committees";
import { payCommitteeSchema } from "@/lib/validations/committees";
import type { CommitteeDto, CommitteePaymentDto } from "@/lib/queries/committees";
import { formatDate } from "@/lib/dates";
import { formatMoney, round2 } from "@/lib/money";
import { Money } from "@/components/shared/money";
import { MoneyInput } from "@/components/shared/money-input";
import { StatusBadge } from "@/components/shared/status-badge";
import { SubmitButton } from "@/components/shared/submit-button";
import { applyFieldErrors } from "@/lib/forms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { monthLabel, paymentPeriod } from "./format";

type PayCommitteeInput = z.input<typeof payCommitteeSchema>;

/** "Mark paid" step shown inside the payments dialog (US6.2 AC3). */
export function PayCommitteeForm({
  committee,
  payment,
  today,
  onBack,
  onDone,
}: {
  committee: CommitteeDto;
  payment: CommitteePaymentDto;
  today: string;
  onBack: () => void;
  onDone: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<PayCommitteeInput>({
    resolver: zodResolver(payCommitteeSchema),
    defaultValues: { id: payment.id, paidOn: today, amount: payment.amount },
  });

  function onSubmit(values: PayCommitteeInput) {
    startTransition(async () => {
      const result = await payCommitteePayment(values);
      if (!result.ok) {
        applyFieldErrors(form, result.fieldErrors);
        toast.error(result.error);
        return;
      }
      const remaining = committee.remaining === null ? null : Math.max(0, round2(committee.remaining - (values.amount ?? payment.amount)));
      toast.success(remaining === null ? "Contribution paid" : `Contribution paid · ${formatMoney(remaining)} remaining`);
      onDone();
      router.refresh();
    });
  }

  return (
    <Form {...form}>
      <form id="pay-committee-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <PaymentSummary committee={committee} payment={payment} />
        <FormField
          control={form.control}
          name="paidOn"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Paid on</FormLabel>
              <FormControl>
                <Input type="date" max="2100-12-31" {...field} value={field.value ?? ""} autoFocus />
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
              <FormLabel>Amount paid</FormLabel>
              <FormControl>
                <MoneyInput value={field.value ?? null} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} />
              </FormControl>
              <FormDescription>
                Scheduled contribution is <Money value={payment.amount} tone="neutral" />. The expense recorded under Committee contribution uses the amount entered here.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex gap-2 pt-2 sm:justify-end">
          <Button type="button" variant="outline" className="flex-1 sm:flex-none" onClick={onBack} disabled={pending}>
            Back
          </Button>
          <SubmitButton pending={pending} className="flex-1 sm:flex-none">
            Mark paid
          </SubmitButton>
        </div>
      </form>
    </Form>
  );
}

/** "Mark as unpaid" confirmation shown inside the payments dialog (CC4 AC2). */
export function UnpayCommitteeConfirm({
  committee,
  payment,
  onBack,
  onDone,
}: {
  committee: CommitteeDto;
  payment: CommitteePaymentDto;
  onBack: () => void;
  onDone: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function confirm() {
    startTransition(async () => {
      const result = await unpayCommitteePayment(payment.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`${monthLabel(paymentPeriod(payment))} marked as unpaid`);
      onDone();
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <PaymentSummary committee={committee} payment={payment} />
      <p className="text-sm text-muted-foreground">
        The expense transaction of <Money value={payment.amount} tone="neutral" className="font-medium text-foreground" />
        {payment.paidOn ? ` recorded on ${formatDate(payment.paidOn)}` : null} will be removed
        {committee.status === "completed" ? " and the committee becomes active again" : null}.
      </p>
      <div className="flex gap-2 pt-2 sm:justify-end">
        <Button type="button" variant="outline" className="flex-1 sm:flex-none" onClick={onBack} disabled={pending}>
          Back
        </Button>
        <Button type="button" className="flex-1 sm:flex-none" onClick={confirm} disabled={pending} aria-busy={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          Mark as unpaid
        </Button>
      </div>
    </div>
  );
}

function PaymentSummary({ committee, payment }: { committee: CommitteeDto; payment: CommitteePaymentDto }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-lg bg-muted px-3 py-2.5 text-sm">
      <dt className="text-muted-foreground">Committee</dt>
      <dd className="truncate text-right font-medium">{committee.name}</dd>
      <dt className="text-muted-foreground">Month</dt>
      <dd className="text-right">{monthLabel(paymentPeriod(payment))}</dd>
      <dt className="text-muted-foreground">Due date</dt>
      <dd className="flex items-center justify-end gap-2">
        {formatDate(payment.dueDate)}
        <StatusBadge status={payment.derivedStatus} size="sm" />
      </dd>
      {payment.paidOn ? (
        <>
          <dt className="text-muted-foreground">Paid on</dt>
          <dd className="text-right">{formatDate(payment.paidOn)}</dd>
        </>
      ) : null}
      <dt className="text-muted-foreground">Amount</dt>
      <dd className="text-right">
        <Money value={payment.amount} tone="neutral" className="font-semibold" />
      </dd>
    </dl>
  );
}
