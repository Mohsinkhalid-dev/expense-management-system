"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CreditCard } from "lucide-react";
import { toast } from "sonner";
import { createCard, updateCard } from "@/lib/actions/credit-cards";
import { creditCardInputSchema, type CreditCardInput, type CreditCardValues } from "@/lib/validations/credit-cards";
import type { CardDto } from "@/lib/queries/credit-cards";
import { BANKS } from "@/lib/banks";
import { ResponsiveDialog } from "@/components/shared/responsive-dialog";
import { MoneyInput } from "@/components/shared/money-input";
import { NumberInput } from "@/components/shared/number-input";
import { SubmitButton } from "@/components/shared/submit-button";
import { BankLogo } from "@/components/shared/bank-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { applyFieldErrors } from "@/lib/forms";

export function CardDialog({
  open,
  onOpenChange,
  initial,
  defaultCardholderName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When set, the dialog edits this card. */
  initial?: CardDto | null;
  defaultCardholderName?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const isEdit = Boolean(initial);

  const form = useForm<CreditCardInput, unknown, CreditCardValues>({
    resolver: zodResolver(creditCardInputSchema),
    defaultValues: blankValues(defaultCardholderName),
  });

  useEffect(() => {
    if (!open) return;
    form.reset(initial ? fromCard(initial) : blankValues(defaultCardholderName));
  }, [open, initial, defaultCardholderName, form]);

  function onSubmit(values: CreditCardValues) {
    startTransition(async () => {
      const result = initial ? await updateCard(initial.id, values) : await createCard(values);
      if (!result.ok) {
        applyFieldErrors(form, result.fieldErrors);
        toast.error(result.error);
        return;
      }
      toast.success(isEdit ? "Card updated" : "Card added");
      onOpenChange(false);
      router.refresh();
    });
  }

  const bankCode = useWatch({ control: form.control, name: "bankCode" });
  const lastFour = useWatch({ control: form.control, name: "lastFour" });
  const bank = BANKS.find((b) => b.code === bankCode);

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? "Edit card" : "Add card"}
      description={isEdit ? undefined : "Only the last four digits are stored. Amounts are in Pakistani Rupees."}
      className="sm:max-w-lg"
      footer={
        <div className="flex w-full gap-2 sm:justify-end">
          <Button type="button" variant="outline" className="flex-1 sm:flex-none" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <SubmitButton form="card-form" pending={pending} className="flex-1 sm:flex-none">
            {isEdit ? "Save changes" : "Add card"}
          </SubmitButton>
        </div>
      }
    >
      <Form {...form}>
        <form id="card-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {/* Live preview of the tile header (desktop only) */}
          <div className="hidden items-center gap-3 rounded-lg border bg-muted/40 p-3 md:flex" aria-hidden>
            {bank ? (
              <BankLogo bankCode={bank.code} size={40} />
            ) : (
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-dashed text-muted-foreground">
                <CreditCard className="size-5" />
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{bank?.name ?? "Pick a bank"}</p>
              <p className="text-sm tabular-nums text-muted-foreground">•••• {lastFour || "····"}</p>
            </div>
          </div>

          <FormField
            control={form.control}
            name="bankCode"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Bank</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select a bank" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {BANKS.map((b) => (
                      <SelectItem key={b.code} value={b.code}>
                        <BankLogo bankCode={b.code} size={24} rounded="rounded-md" />
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[7rem_1fr]">
            <FormField
              control={form.control}
              name="lastFour"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Last 4 digits</FormLabel>
                  <FormControl>
                    <Input
                      inputMode="numeric"
                      maxLength={4}
                      pattern="\d{4}"
                      autoComplete="off"
                      placeholder="1234"
                      className="tabular-nums"
                      {...field}
                      value={field.value ?? ""}
                      onChange={(e) => field.onChange(e.target.value.replace(/\D/g, "").slice(0, 4))}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="cardholderName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Cardholder name</FormLabel>
                  <FormControl>
                    <Input autoComplete="off" placeholder="Name on the card" {...field} value={field.value ?? ""} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="creditLimit"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Credit limit</FormLabel>
                  <FormControl>
                    <MoneyInput value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} placeholder="0" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="outstandingBalance"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Outstanding balance</FormLabel>
                  <FormControl>
                    <MoneyInput value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} placeholder="0" />
                  </FormControl>
                  <FormDescription>What you currently owe. Statements and payments keep it updated.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="billingDay"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Billing day</FormLabel>
                  <FormControl>
                    <NumberInput min={1} max={31} step={1} placeholder="5" value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} />
                  </FormControl>
                  <FormDescription>Day of month</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="dueDay"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Due day</FormLabel>
                  <FormControl>
                    <NumberInput min={1} max={31} step={1} placeholder="25" value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} />
                  </FormControl>
                  <FormDescription>Day of month</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="annualFee"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Annual fee</FormLabel>
                  <FormControl>
                    <MoneyInput value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} placeholder="0" />
                  </FormControl>
                  <FormDescription>Enter 0 if the card has no annual fee.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="marketFeePercent"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Market fee %</FormLabel>
                  <FormControl>
                    <NumberInput
                      min={1}
                      max={5}
                      step={0.25}
                      inputMode="decimal"
                      placeholder="2"
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      ref={field.ref}
                    />
                  </FormControl>
                  <FormDescription>Charged when paying through a market agent (1% to 5%).</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          {isEdit ? (
            <FormField
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between gap-4 rounded-lg border p-3">
                  <div className="space-y-0.5">
                    <FormLabel>Active</FormLabel>
                    <FormDescription>Inactive cards are excluded from totals and the dashboard.</FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} aria-label="Active" />
                  </FormControl>
                </FormItem>
              )}
            />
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

function blankValues(cardholderName?: string): CreditCardInput {
  return {
    bankCode: "",
    lastFour: "",
    cardholderName: cardholderName ?? "",
    creditLimit: Number.NaN,
    outstandingBalance: 0,
    billingDay: Number.NaN,
    dueDay: Number.NaN,
    annualFee: 0,
    marketFeePercent: 2,
    isActive: true,
    notes: "",
  };
}

function fromCard(card: CardDto): CreditCardInput {
  return {
    bankCode: card.bankCode,
    lastFour: card.lastFour,
    cardholderName: card.cardholderName,
    creditLimit: card.creditLimit,
    outstandingBalance: card.outstandingBalance,
    billingDay: card.billingDay,
    dueDay: card.dueDay,
    annualFee: card.annualFee,
    marketFeePercent: card.marketFeePercent,
    isActive: card.isActive,
    notes: card.notes ?? "",
  };
}
