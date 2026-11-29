"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { createCardPayment } from "@/lib/actions/credit-cards";
import {
  cardPaymentInputSchema,
  PAYMENT_METHOD_LABEL,
  PAYMENT_METHODS,
  type CardPaymentInput,
  type CardPaymentValues,
} from "@/lib/validations/credit-cards";
import type { CardDto, StatementDto } from "@/lib/queries/credit-cards";
import { todayISO } from "@/lib/dates";
import { formatMoney, formatPercent, percentOf, round2 } from "@/lib/money";
import { ResponsiveDialog } from "@/components/shared/responsive-dialog";
import { MoneyInput } from "@/components/shared/money-input";
import { Money } from "@/components/shared/money";
import { NumberInput } from "@/components/shared/number-input";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { SearchableSelect } from "@/components/shared/searchable-select";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { applyFieldErrors } from "@/lib/forms";
import { cardTitle, periodShort } from "./format";

/** Radix Select cannot hold an empty-string value; this maps to `statementId: ""` (→ null). */
const NO_STATEMENT = "__none";

export function PaymentDialog({
  open,
  onOpenChange,
  card,
  statements,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  card: CardDto;
  /** All statements of the card (period desc, as returned by `listStatements`). */
  statements: StatementDto[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  // Unpaid first (oldest → most urgent), then paid history (most recent first).
  const unpaid = unpaidOldestFirst(statements);
  const paid = statements.filter((s) => s.derivedStatus === "paid");

  const form = useForm<CardPaymentInput, unknown, CardPaymentValues>({
    resolver: zodResolver(cardPaymentInputSchema),
    defaultValues: blankValues(card, unpaid[0] ?? null),
  });

  const defaultStatementId = unpaidOldestFirst(statements)[0]?.id ?? "";
  const resetKey = `${card.id}:${defaultStatementId}`;
  useEffect(() => {
    if (!open) return;
    form.reset(blankValues(card, unpaidOldestFirst(statements)[0] ?? null));
    // Reset on open / card or default-statement change only (see transaction-dialog).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, resetKey]);

  function onStatementChange(value: string) {
    const id = value === NO_STATEMENT ? "" : value;
    form.setValue("statementId", id, { shouldDirty: true });
    const s = statements.find((x) => x.id === id);
    if (s && s.remaining > 0) form.setValue("amount", s.remaining, { shouldDirty: true, shouldValidate: form.formState.isSubmitted });
  }

  function onSubmit(values: CardPaymentValues) {
    startTransition(async () => {
      const result = await createCardPayment(values);
      if (!result.ok) {
        applyFieldErrors(form, result.fieldErrors);
        toast.error(result.error);
        return;
      }
      toast.success(`Payment recorded · ${formatMoney(result.data.totalPaid)}`);
      onOpenChange(false);
      router.refresh();
    });
  }

  const amount = useWatch({ control: form.control, name: "amount" });
  const method = useWatch({ control: form.control, name: "method" });
  const safeAmount = typeof amount === "number" && Number.isFinite(amount) && amount > 0 ? amount : 0;
  const isMarket = method === "market";
  const feePercentValue = useWatch({ control: form.control, name: "feePercent" });
  const feePercent = typeof feePercentValue === "number" && Number.isFinite(feePercentValue) ? feePercentValue : card.marketFeePercent;
  const fee = isMarket ? percentOf(safeAmount, feePercent) : 0;
  const totalPaid = round2(safeAmount + fee);
  // Market agent: bill is settled but the card is swiped straight back for the amount, so the
  // balance owed stays put and only the fee is an expense. Own funds: the balance drops.
  const outstandingAfter = isMarket ? card.outstandingBalance : Math.max(0, round2(card.outstandingBalance - safeAmount));
  const expenseRecorded = isMarket ? fee : safeAmount;
  const exceeds = !isMarket && safeAmount > card.outstandingBalance;

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Record payment"
      description={cardTitle(card)}
      footer={
        <div className="flex w-full gap-2 sm:justify-end">
          <Button type="button" variant="outline" className="flex-1 sm:flex-none" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <SubmitButton form="payment-form" pending={pending} className="flex-1 sm:flex-none">
            Record payment
          </SubmitButton>
        </div>
      }
    >
      <Form {...form}>
        <form id="payment-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField
            control={form.control}
            name="statementId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Apply to statement</FormLabel>
                <FormControl>
                  <SearchableSelect
                    value={field.value || NO_STATEMENT}
                    onValueChange={onStatementChange}
                    placeholder="Select a statement"
                    searchPlaceholder="Search statements…"
                    options={[
                      ...unpaid.map((s) => ({
                        value: s.id,
                        label: `${periodShort(s.periodMonth, s.periodYear)} · ${formatMoney(s.remaining)} remaining`,
                      })),
                      ...paid.map((s) => ({ value: s.id, label: `${periodShort(s.periodMonth, s.periodYear)} · Paid` })),
                      { value: NO_STATEMENT, label: "No statement" },
                    ]}
                  />
                </FormControl>
                {statements.length === 0 ? (
                  <FormDescription>
                    {isMarket
                      ? "No statements yet — the fee is still recorded; the outstanding stays as it is."
                      : "No statements yet — the payment still reduces the outstanding balance."}
                  </FormDescription>
                ) : null}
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
                  <MoneyInput value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} placeholder="0" autoFocus />
                </FormControl>
                <FormDescription>
                  Outstanding: <Money value={card.outstandingBalance} tone="neutral" owed />
                </FormDescription>
                {exceeds ? (
                  <p className="text-xs text-warning">
                    Amount exceeds the outstanding balance; it will be set to <Money value={0} tone="neutral" />.
                  </p>
                ) : null}
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="paymentDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Payment date</FormLabel>
                  <FormControl>
                    <Input type="date" max="2100-12-31" {...field} value={field.value ?? ""} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="method"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Method</FormLabel>
                  <FormControl>
                    <SearchableSelect
                      value={field.value}
                      onValueChange={field.onChange}
                      placeholder="Select a method"
                      searchable={false}
                      options={PAYMENT_METHODS.map((m) => ({ value: m, label: PAYMENT_METHOD_LABEL[m] }))}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          {isMarket ? (
            <FormField
              control={form.control}
              name="feePercent"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Market fee % for this payment</FormLabel>
                  <FormControl>
                    <NumberInput min={1} max={5} step={0.25} className="w-32" value={field.value ?? null} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} />
                  </FormControl>
                  <FormDescription>Defaults to the card&apos;s {formatPercent(card.marketFeePercent)}; change it if the agent charged a different rate.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          ) : null}

          {isMarket ? (
            <div className="space-y-1 rounded-md bg-muted p-3 text-sm" aria-live="polite">
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Amount</span>
                <Money value={safeAmount} tone="neutral" />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Market fee ({formatPercent(feePercent)})</span>
                <Money value={fee} tone="neutral" />
              </div>
              <Separator className="my-2" />
              <div className="flex items-center justify-between gap-3 font-semibold">
                <span>Total paid</span>
                <Money value={totalPaid} tone="neutral" />
              </div>
              <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                <span>Outstanding after payment</span>
                <Money value={outstandingAfter} tone="neutral" owed />
              </div>
              <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                <span>Expense recorded</span>
                <Money value={expenseRecorded} tone="neutral" />
              </div>
              <p className="pt-1 text-xs text-muted-foreground">
                {isMarket
                  ? "The agent settles the bill and swipes the card for the same amount, so the outstanding stays as it is — only the fee is recorded as an expense."
                  : "Paid from your own funds: the outstanding drops by the amount and the amount is recorded as an expense."}
              </p>
            </div>
          ) : null}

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

/** `listStatements` is period-desc; the default target is the oldest unpaid statement (US4.6 AC1). */
function unpaidOldestFirst(statements: StatementDto[]): StatementDto[] {
  return statements.filter((s) => s.derivedStatus !== "paid").slice().reverse();
}

function blankValues(card: CardDto, statement: StatementDto | null): CardPaymentInput {
  return {
    cardId: card.id,
    statementId: statement?.id ?? "",
    amount: statement && statement.remaining > 0 ? statement.remaining : Number.NaN,
    paymentDate: todayISO(),
    method: "bank_transfer",
    feePercent: card.marketFeePercent,
    notes: "",
  };
}
