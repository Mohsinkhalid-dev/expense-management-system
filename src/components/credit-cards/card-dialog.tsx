"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CreditCard } from "lucide-react";
import { toast } from "sonner";
import { createCard, updateCard } from "@/lib/actions/credit-cards";
import { creditCardFieldsSchema, type CreditCardValues } from "@/lib/validations/credit-cards";
import type { CardDto } from "@/lib/queries/credit-cards";
import { BANKS } from "@/lib/banks";
import { CARD_NETWORKS, CARD_NETWORK_LABEL, cardDigits, detectCardNetwork, formatCardNumber, isValidCardEntry, lastFourOf } from "@/lib/card-network";
import { CardNetworkIcon } from "@/components/shared/card-network-icon";
import { MONTH_NAMES, currentPeriod, dateForDay, daysUntil, isValidISODate, nextDayAfter, todayISO } from "@/lib/dates";
import { formatMoney, percentOf } from "@/lib/money";
import { cn } from "@/lib/utils";
import { ResponsiveDialog } from "@/components/shared/responsive-dialog";
import { MoneyInput } from "@/components/shared/money-input";
import { NumberInput } from "@/components/shared/number-input";
import { SubmitButton } from "@/components/shared/submit-button";
import { BankLogo } from "@/components/shared/bank-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { SearchableSelect } from "@/components/shared/searchable-select";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { applyFieldErrors } from "@/lib/forms";

/**
 * What the form holds: the server schema minus the stored identifiers, plus the full number the
 * user types. The number is reduced to last-four + network in onSubmit and never leaves the browser.
 */
const cardFormSchema = creditCardFieldsSchema
  .omit({ lastFour: true })
  .extend({ cardNumber: z.string() });
type CardFormInput = z.input<typeof cardFormSchema>;
type CardFormValues = z.output<typeof cardFormSchema>;

const EXPIRY_YEARS = Array.from({ length: 16 }, (_, i) => new Date().getFullYear() - 1 + i);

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

  const form = useForm<CardFormInput, unknown, CardFormValues>({
    resolver: zodResolver(cardFormSchema),
    defaultValues: blankValues(defaultCardholderName),
  });

  // The card stores a billing DAY and a due DAY; the form asks for two calendar dates and derives
  // the days from them, so the user also sees how many days they get to pay.
  const [dates, setDates] = useState<{ billing: string; due: string }>({ billing: "", due: "" });

  useEffect(() => {
    if (!open) return;
    function resetForm() {
      form.reset(initial ? fromCard(initial) : blankValues(defaultCardholderName));
      setDates(initial ? datesFromDays(initial.billingDay, initial.dueDay) : { billing: "", due: "" });
    }
    resetForm();
  }, [open, initial, defaultCardholderName, form]);

  function setDate(which: "billing" | "due", iso: string) {
    const next = { ...dates, [which]: iso };
    setDates(next);
    const validate = form.formState.isSubmitted;
    form.setValue(which === "billing" ? "billingDay" : "dueDay", isValidISODate(iso) ? Number(iso.slice(8, 10)) : Number.NaN, {
      shouldValidate: validate,
      shouldDirty: true,
    });
  }

  const graceDays = isValidISODate(dates.billing) && isValidISODate(dates.due) ? daysUntil(dates.due, dates.billing) : null;

  function onSubmit(values: CardFormValues) {
    const { cardNumber, ...rest } = values;
    const digits = cardDigits(cardNumber);
    let identity: Pick<CreditCardValues, "lastFour" | "cardNetwork">;
    if (digits.length === 0 && initial) {
      identity = { lastFour: initial.lastFour, cardNetwork: values.cardNetwork ?? null };
    } else if (!isValidCardEntry(digits)) {
      form.setError("cardNumber", {
        message:
          digits.length < 4
            ? "Enter the last 4 digits"
            : digits.length < 13
              ? "Enter the last 4 digits on their own, or the full card number"
              : "That card number is not valid — check the digits",
      });
      return;
    } else {
      identity = { lastFour: lastFourOf(digits), cardNetwork: values.cardNetwork ?? null };
    }
    const payload: CreditCardValues = { ...rest, ...identity };
    startTransition(async () => {
      const result = initial ? await updateCard(initial.id, payload) : await createCard(payload);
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
  const cardNumber = useWatch({ control: form.control, name: "cardNumber" }) ?? "";
  const typedDigits = cardDigits(cardNumber);
  const network = useWatch({ control: form.control, name: "cardNetwork" }) ?? null;
  const lastFour = typedDigits.length >= 4 ? lastFourOf(typedDigits) : typedDigits ? "" : (initial?.lastFour ?? "");
  const outstanding = useWatch({ control: form.control, name: "outstandingBalance" });
  const feePercent = useWatch({ control: form.control, name: "marketFeePercent" });
  const annualFee = useWatch({ control: form.control, name: "annualFee" });
  const annualFeeMonth = useWatch({ control: form.control, name: "annualFeeMonth" });
  const bank = BANKS.find((b) => b.code === bankCode);
  // Next statement that will carry the annual fee: this year's if that month is still ahead
  // (or current), otherwise next year's.
  const nextAnnualFee = (() => {
    if (typeof annualFeeMonth !== "number" || !Number.isFinite(annualFeeMonth)) return null;
    const now = currentPeriod();
    const year = annualFeeMonth >= now.month ? now.year : now.year + 1;
    const amount = Number.isFinite(annualFee) && annualFee > 0 ? ` · ${formatMoney(annualFee)}` : "";
    return `${MONTH_NAMES[annualFeeMonth - 1]} ${year} statement${amount}`;
  })();
  const rewardPoints = useWatch({ control: form.control, name: "rewardPoints" });
  const pointsUsed = useWatch({ control: form.control, name: "pointsUsed" });
  const earned = Number.isFinite(rewardPoints) ? Number(rewardPoints) : 0;
  const used = Number.isFinite(pointsUsed) ? Number(pointsUsed) : 0;
  const pointsRemaining = earned - used;
  const marketFee =
    Number.isFinite(outstanding) && Number.isFinite(feePercent) && outstanding > 0 && feePercent > 0
      ? percentOf(outstanding, feePercent)
      : null;

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? "Edit card" : "Add card"}
      description={isEdit ? undefined : "Only the last four digits are stored. Amounts are in Pakistani Rupees."}
      className="sm:max-w-xl"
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
        <form id="card-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-6" noValidate>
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
              <p className="flex items-center gap-2 text-sm tabular-nums text-muted-foreground">
                <CardNetworkIcon network={network} className="h-4" />
                <span>•••• {lastFour || "····"}</span>
              </p>
            </div>
          </div>

          <FormSection title="Card details">
            <FormField
              control={form.control}
              name="bankCode"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>Bank</FormLabel>
                  <FormControl>
                    <SearchableSelect
                      value={field.value}
                      onValueChange={field.onChange}
                      placeholder="Select a bank"
                      searchPlaceholder="Search banks…"
                      options={BANKS.map((b) => ({
                        value: b.code,
                        label: b.name,
                        keywords: b.shortName,
                        icon: <BankLogo bankCode={b.code} size={24} rounded="rounded-md" />,
                      }))}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="cardNumber"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Last 4 digits</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Input
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder={initial ? `•••• ${initial.lastFour} (type to change)` : "1736 — or the full number"}
                        className="pr-14 tabular-nums"
                        {...field}
                        value={formatCardNumber(field.value ?? "")}
                        onChange={(e) => {
                          const digits = cardDigits(e.target.value);
                          field.onChange(digits);
                          // Four digits are the last four, whose leading digits say nothing about
                          // the network — only a longer entry is a real prefix to detect from.
                          if (digits.length > 4) {
                            const detected = detectCardNetwork(digits);
                            if (detected) form.setValue("cardNetwork", detected, { shouldDirty: true });
                          }
                        }}
                      />
                      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center" aria-hidden>
                        <CardNetworkIcon network={network} />
                      </span>
                    </div>
                  </FormControl>
                  <FormDescription>
                    The last 4 digits are all that is saved. Type the full number instead and it is
                    checked and reduced to its last 4 here in the browser.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="cardNetwork"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Network</FormLabel>
                  <FormControl>
                    <SearchableSelect
                      value={field.value ?? ""}
                      onValueChange={(v) => field.onChange(v || null)}
                      placeholder="Select"
                      searchable={false}
                      options={CARD_NETWORKS.map((n) => ({ value: n, label: CARD_NETWORK_LABEL[n], icon: <CardNetworkIcon network={n} /> }))}
                    />
                  </FormControl>
                  <FormDescription>Detected from a full number; pick it yourself when you enter only the last 4.</FormDescription>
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
            <div data-slot="form-item" className="grid content-start gap-2">
              <span className="text-sm font-medium">Card expiry</span>
              {/* The month reads "11 · November"; the year only ever shows four digits, so an
                  even split would truncate the month while leaving the year half empty. */}
              <div className="grid grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] gap-2">
                <FormField
                  control={form.control}
                  name="expiryMonth"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="sr-only">Expiry month</FormLabel>
                      <FormControl>
                        <SearchableSelect
                          value={typeof field.value === "number" && Number.isFinite(field.value) ? String(field.value) : ""}
                          onValueChange={(v) => field.onChange(v ? Number(v) : Number.NaN)}
                          placeholder="MM"
                          searchPlaceholder="Month…"
                          options={MONTH_NAMES.map((name, i) => ({ value: String(i + 1), label: `${String(i + 1).padStart(2, "0")} · ${name}` }))}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="expiryYear"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="sr-only">Expiry year</FormLabel>
                      <FormControl>
                        <SearchableSelect
                          value={typeof field.value === "number" && Number.isFinite(field.value) ? String(field.value) : ""}
                          onValueChange={(v) => field.onChange(v ? Number(v) : Number.NaN)}
                          placeholder="YYYY"
                          searchPlaceholder="Year…"
                          options={EXPIRY_YEARS.map((y) => ({ value: String(y), label: String(y) }))}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>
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
                  <FormDescription>What you currently owe. Fees and interest can take this past the limit.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </FormSection>

          <FormSection title="Billing & fees">
            <FormField
              control={form.control}
              name="billingDay"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Statement date</FormLabel>
                  <FormControl>
                    <Input type="date" value={dates.billing} onChange={(e) => setDate("billing", e.target.value)} onBlur={field.onBlur} ref={field.ref} />
                  </FormControl>
                  <FormDescription>Repeats on this day every month.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="dueDay"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Payment due date</FormLabel>
                  <FormControl>
                    <Input
                      type="date"
                      value={dates.due}
                      min={dates.billing || undefined}
                      onChange={(e) => setDate("due", e.target.value)}
                      onBlur={field.onBlur}
                      ref={field.ref}
                    />
                  </FormControl>
                  <FormDescription>Repeats on this day every month.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <ReadOnlyField id="card-grace-days" label="Days to pay" hint="Statement date → due date" value={graceDays === null ? "" : `${graceDays} ${Math.abs(graceDays) === 1 ? "day" : "days"}`} />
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
              name="annualFeeMonth"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Fee charged in</FormLabel>
                  <FormControl>
                    <SearchableSelect
                      value={typeof field.value === "number" && Number.isFinite(field.value) ? String(field.value) : ""}
                      onValueChange={(v) => field.onChange(v ? Number(v) : Number.NaN)}
                      placeholder="Month (optional)"
                      searchPlaceholder="Search months…"
                      options={MONTH_NAMES.map((name, i) => ({ value: String(i + 1), label: name }))}
                    />
                  </FormControl>
                  <FormDescription>The month whose statement includes the fee.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <ReadOnlyField id="card-next-annual-fee" label="Next annual fee" hint="When the fee will next appear on a bill." value={nextAnnualFee ?? ""} />
          </FormSection>

          <FormSection title="Market payments">
            <FormField
              control={form.control}
              name="marketFeePercent"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Market fee %</FormLabel>
                  <FormControl>
                    <NumberInput min={1} max={5} step={0.25} inputMode="decimal" placeholder="2" value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} />
                  </FormControl>
                  <FormDescription>Charged by a market agent (1% to 5%).</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <ReadOnlyField
              id="card-market-fee"
              label="Market payment fee"
              hint="Fee on the outstanding balance if paid through an agent."
              value={marketFee === null ? "" : formatMoney(marketFee)}
              placeholder="Rs 0"
              numeric
            />
            <FormField
              control={form.control}
              name="marketAgentName"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>Market agent name</FormLabel>
                  <FormControl>
                    <Input autoComplete="off" placeholder="e.g. Ali Mobile Shop" {...field} value={field.value ?? ""} />
                  </FormControl>
                  <FormDescription>Who you usually pay this card through (optional).</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </FormSection>

          <FormSection title="Reward points">
            <FormField
              control={form.control}
              name="rewardPoints"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Points earned</FormLabel>
                  <FormControl>
                    <NumberInput min={0} step={1} placeholder="0" value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="pointsUsed"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Points used</FormLabel>
                  <FormControl>
                    <NumberInput min={0} step={1} placeholder="0" value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <ReadOnlyField
              id="card-points-remaining"
              label="Points remaining"
              value={earned || used ? pointsRemaining.toLocaleString("en-PK") : ""}
              numeric
              className={pointsRemaining < 0 ? "text-money-negative" : undefined}
            />
            <FormField
              control={form.control}
              name="pointsExpiry"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Points expire on</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} value={field.value ?? ""} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </FormSection>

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

function blankValues(cardholderName?: string): CardFormInput {
  return {
    bankCode: "",
    cardNumber: "",
    cardNetwork: null,
    expiryMonth: Number.NaN,
    expiryYear: Number.NaN,
    cardholderName: cardholderName ?? "",
    creditLimit: Number.NaN,
    outstandingBalance: 0,
    billingDay: Number.NaN,
    dueDay: Number.NaN,
    annualFee: 0,
    annualFeeMonth: Number.NaN,
    marketFeePercent: 2,
    marketAgentName: "",
    rewardPoints: Number.NaN,
    pointsUsed: Number.NaN,
    pointsExpiry: "",
    isActive: true,
    notes: "",
  };
}

function fromCard(card: CardDto): CardFormInput {
  return {
    bankCode: card.bankCode,
    cardNumber: "",
    cardNetwork: card.cardNetwork,
    expiryMonth: card.expiryMonth ?? Number.NaN,
    expiryYear: card.expiryYear ?? Number.NaN,
    cardholderName: card.cardholderName,
    creditLimit: card.creditLimit,
    outstandingBalance: card.outstandingBalance,
    billingDay: card.billingDay,
    dueDay: card.dueDay,
    annualFee: card.annualFee,
    annualFeeMonth: card.annualFeeMonth ?? Number.NaN,
    marketFeePercent: card.marketFeePercent,
    marketAgentName: card.marketAgentName ?? "",
    rewardPoints: card.rewardPoints,
    pointsUsed: card.pointsUsed,
    pointsExpiry: card.pointsExpiry ?? "",
    isActive: card.isActive,
    notes: card.notes ?? "",
  };
}

/** Calendar dates for an existing card's billing/due days: the statement that is coming up next, and the due date that follows it. */
function datesFromDays(billingDay: number, dueDay: number): { billing: string; due: string } {
  const today = todayISO();
  const thisMonth = dateForDay(currentPeriod(), billingDay);
  const billing = thisMonth >= today ? thisMonth : nextDayAfter(today, billingDay);
  return { billing, due: nextDayAfter(billing, dueDay) };
}

/** A titled group of fields; children lay out two per row on sm+ (use `sm:col-span-2` for full width). */
function FormSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-1 w-full border-b pb-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</legend>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

/** Derived, non-editable value shown like an input so it lines up with its neighbours. */
function ReadOnlyField({
  id,
  label,
  value,
  hint,
  placeholder = "—",
  numeric = false,
  className,
}: {
  id: string;
  label: string;
  value: string;
  hint?: string;
  placeholder?: string;
  numeric?: boolean;
  className?: string;
}) {
  return (
    <div data-slot="form-item" className="grid content-start gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <Input
        id={id}
        readOnly
        tabIndex={-1}
        aria-live="polite"
        value={value}
        placeholder={placeholder}
        className={cn("bg-muted/50 text-muted-foreground", numeric && "tabular-nums", className)}
      />
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
