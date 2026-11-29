"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { toast } from "sonner";
import { createLoan, updateLoan } from "@/lib/actions/loans";
import {
  LOAN_TYPES,
  LOAN_TYPE_LABEL,
  loanInputSchema,
  type LoanInput,
  type LoanValues,
} from "@/lib/validations/loans";
import type { LoanDto } from "@/lib/queries/loans";
import { BANKS, INSTALLMENT_PROVIDERS, findLenderByName } from "@/lib/banks";

const ALL_LENDERS = [...BANKS, ...INSTALLMENT_PROVIDERS];
import {
  addMonthsClamped,
  formatDate,
  isValidISODate,
  todayISO,
} from "@/lib/dates";
import { formatMoney, round2 } from "@/lib/money";
import { cn } from "@/lib/utils";
import { ResponsiveDialog } from "@/components/shared/responsive-dialog";
import { MoneyInput } from "@/components/shared/money-input";
import { Money } from "@/components/shared/money";
import { SubmitButton } from "@/components/shared/submit-button";
import { BankLogo } from "@/components/shared/bank-logo";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SearchableSelect } from "@/components/shared/searchable-select";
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

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

export function LoanDialog({
  open,
  onOpenChange,
  initial,
  defaultBorrowerName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When set, the dialog edits this loan. */
  initial?: LoanDto | null;
  /** Pre-filled borrower for a new loan (the signed-in user's name). */
  defaultBorrowerName?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const isEdit = Boolean(initial);
  // Total payable mirrors the financed amount, and the EMI follows total ÷ installments, until
  // the user edits them by hand.
  const payableTouched = useRef(false);
  const emiTouched = useRef(false);
  // Plan length is entered as years + months; the form stores the total number of installments.
  const [tenure, setTenure] = useState<{ years: string; months: string }>({
    years: "",
    months: "",
  });

  const form = useForm<LoanInput, unknown, LoanValues>({
    resolver: zodResolver(loanInputSchema),
    defaultValues: blankValues(defaultBorrowerName),
  });

  useEffect(() => {
    if (!open) return;
    function resetForm() {
      payableTouched.current = initial
        ? initial.totalPayable !== initial.principalAmount
        : false;
      emiTouched.current = Boolean(initial);
      form.reset(initial ? toInput(initial) : blankValues(defaultBorrowerName));
      setTenure(
        initial
          ? tenureFromCount(initial.totalInstallments)
          : { years: "", months: "" },
      );
    }
    resetForm();
  }, [open, initial, defaultBorrowerName, form]);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form.getValues("loanType") === "personal") {
      // The whole amount is one "installment" due on the day it was taken; payments are added later.
      const amount = form.getValues("principalAmount");
      const taken = form.getValues("startDate");
      form.setValue("totalPayable", amount);
      form.setValue("installmentAmount", amount);
      form.setValue(
        "installmentDay",
        isValidISODate(taken) ? Number(taken.slice(8, 10)) : Number.NaN,
      );
      form.setValue("totalInstallments", Number.NaN);
      form.setValue("bankCode", null);
      form.setValue("borrowerName", "");
    } else if (!form.getValues("bankCode") && lenders) {
      // Typed the store or bank name instead of picking it? Still attach its logo.
      const match = findLenderByName(
        form.getValues("lenderName") ?? "",
        lenders,
      );
      if (match) form.setValue("bankCode", match.code);
    }
    void form.handleSubmit(onSubmit)(event);
  }

  function onSubmit(values: LoanValues) {
    startTransition(async () => {
      const result = initial
        ? await updateLoan(initial.id, values)
        : await createLoan(values);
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

  const [
    loanType,
    bankCode,
    lenderName,
    totalPayable,
    advanceAmount,
    installmentAmount,
    totalInstallments,
    startDate,
    installmentDay,
  ] = useWatch({
    control: form.control,
    name: [
      "loanType",
      "bankCode",
      "lenderName",
      "totalPayable",
      "advanceAmount",
      "installmentAmount",
      "totalInstallments",
      "startDate",
      "installmentDay",
    ],
  });
  const isBank = loanType === "bank";
  // A friend loan has no schedule: just who, how much, and when — repayments are recorded one by one.
  const isPersonal = loanType === "personal";
  // Installment purchases (stores / BNPL) usually take a down payment first.
  const isOther = loanType === "other";
  // Bank loans pick from the bank list; "other installment" picks from installment stores / BNPL providers.
  const lenders = isBank
    ? BANKS
    : loanType === "other"
      ? INSTALLMENT_PROVIDERS
      : null;
  const payable = Number(totalPayable);
  const advance = Number(advanceAmount);
  const totalCost =
    payable > 0
      ? round2(
          payable + (Number.isFinite(advance) && advance > 0 ? advance : 0),
        )
      : null;
  const count =
    typeof totalInstallments === "number" && Number.isFinite(totalInstallments)
      ? totalInstallments
      : null;

  function setTenurePart(part: "years" | "months", raw: string) {
    const next = { ...tenure, [part]: raw };
    setTenure(next);
    const years = Number(next.years) || 0;
    const months = Number(next.months) || 0;
    const total = years * 12 + months;
    form.setValue("totalInstallments", total > 0 ? total : Number.NaN, {
      shouldValidate: form.formState.isSubmitted,
      shouldDirty: true,
    });
    suggestEmi(payable, total);
  }

  function suggestEmi(payableNow: number, countNow: number) {
    if (emiTouched.current || !(payableNow > 0) || !(countNow > 0)) return;
    form.setValue("installmentAmount", round2(payableNow / countNow), {
      shouldValidate: form.formState.isSubmitted,
    });
  }

  function chooseBank(code: string) {
    form.setValue("bankCode", code, { shouldDirty: true });
    const bank = ALL_LENDERS.find((b) => b.code === code);
    const previous = ALL_LENDERS.find((b) => b.code === bankCode);
    // Fill the lender from the bank unless the user typed their own lender name.
    if (bank && (!lenderName || lenderName === previous?.name)) {
      form.setValue("lenderName", bank.name, {
        shouldValidate: form.formState.isSubmitted,
        shouldDirty: true,
      });
    }
  }

  const remainingBalance = initial
    ? initial.remainingBalance
    : payable > 0
      ? payable
      : null;
  const monthsRemaining = initial ? initial.monthsRemaining : count;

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
      description={
        isEdit
          ? undefined
          : "Amounts are in Pakistani Rupees. Installments are due monthly."
      }
      className="sm:max-w-xl"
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
            form="loan-form"
            pending={pending}
            className="flex-1 sm:flex-none"
          >
            {isEdit ? "Save changes" : "Add loan"}
          </SubmitButton>
        </div>
      }
    >
      <Form {...form}>
        <form id="loan-form" onSubmit={submit} className="space-y-6" noValidate>
          {isEdit && !isPersonal ? (
            <Alert>
              <Info aria-hidden />
              <AlertDescription>
                Changing the total payable, installment amount, day, start date
                or plan length regenerates the unpaid installments. Paid ones
                are kept.
              </AlertDescription>
            </Alert>
          ) : null}

          <FormSection title="Lender">
            <FormField
              control={form.control}
              name="loanType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Loan type</FormLabel>
                  <FormControl>
                    <SearchableSelect
                      value={field.value}
                      onValueChange={field.onChange}
                      placeholder="Select a type"
                      searchable={false}
                      options={LOAN_TYPES.map((t) => ({
                        value: t,
                        label: LOAN_TYPE_LABEL[t],
                      }))}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {lenders ? (
              <FormField
                control={form.control}
                name="bankCode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {isBank ? "Bank" : "Installment store / provider"}
                    </FormLabel>
                    <FormControl>
                      <SearchableSelect
                        value={field.value ?? ""}
                        onValueChange={chooseBank}
                        placeholder={
                          isBank
                            ? "Select a bank"
                            : "Select a store or provider"
                        }
                        searchPlaceholder={
                          isBank ? "Search banks…" : "Search stores…"
                        }
                        options={lenders.map((b) => ({
                          value: b.code,
                          label: b.name,
                          keywords: b.shortName,
                          icon: (
                            <BankLogo
                              bankCode={b.code}
                              size={24}
                              rounded="rounded-md"
                            />
                          ),
                        }))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : null}
            <FormField
              control={form.control}
              name="lenderName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {isPersonal ? "Friend name" : "Lender name"}
                  </FormLabel>
                  <FormControl>
                    <Input
                      placeholder={
                        lenders
                          ? "Filled from your pick, or type your own"
                          : "Who lent you the money"
                      }
                      autoComplete={isPersonal ? "name" : "organization"}
                      {...field}
                      value={field.value ?? ""}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {isPersonal ? (
              <>
                <FormField
                  control={form.control}
                  name="principalAmount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Loan amount</FormLabel>
                      <FormControl>
                        <MoneyInput
                          value={field.value}
                          onChange={field.onChange}
                          onBlur={field.onBlur}
                          ref={field.ref}
                          placeholder="0"
                        />
                      </FormControl>
                      <FormDescription>How much you borrowed.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="startDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date taken</FormLabel>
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
                {isEdit ? (
                  <>
                    <ReadOnlyField
                      id="loan-paid-so-far"
                      label="Paid so far"
                      value={formatMoney(initial!.paidTotal)}
                      hint={`${initial!.paidInstallments} ${initial!.paidInstallments === 1 ? "payment" : "payments"} recorded.`}
                      numeric
                    />
                    <ReadOnlyField
                      id="loan-remaining-balance"
                      label="Remaining balance"
                      value={formatMoney(initial!.remainingBalance)}
                      hint="Loan amount minus what you have paid back."
                      numeric
                    />
                  </>
                ) : null}
              </>
            ) : null}
            {isPersonal ? null : (
              <FormField
                control={form.control}
                name="borrowerName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Borrower name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Whose name the loan is in"
                        autoComplete="name"
                        {...field}
                        value={field.value ?? ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
            {lenders ? (
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Title (optional)</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. Bike loan"
                        {...field}
                        value={field.value ?? ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : null}
          </FormSection>

          {isPersonal ? null : (
            <FormSection title="Amount & plan">
              <FormField
                control={form.control}
                name="principalAmount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Financed amount</FormLabel>
                    <FormControl>
                      <MoneyInput
                        value={field.value}
                        onChange={(v) => {
                          field.onChange(v);
                          if (!payableTouched.current) {
                            form.setValue("totalPayable", v, {
                              shouldValidate: form.formState.isSubmitted,
                            });
                            suggestEmi(Number(v), count ?? 0);
                          }
                        }}
                        onBlur={field.onBlur}
                        ref={field.ref}
                        placeholder="0"
                      />
                    </FormControl>
                    <FormDescription>
                      {isOther
                        ? "Price the store financed."
                        : "What the bank gave you."}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {isOther ? (
                <FormField
                  control={form.control}
                  name="advanceAmount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Advance amount</FormLabel>
                      <FormControl>
                        <MoneyInput
                          value={field.value}
                          onChange={field.onChange}
                          onBlur={field.onBlur}
                          ref={field.ref}
                          placeholder="0"
                        />
                      </FormControl>
                      <FormDescription>
                        Paid up front, not in installments.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ) : null}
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
                          suggestEmi(Number(v), count ?? 0);
                        }}
                        onBlur={field.onBlur}
                        ref={field.ref}
                        placeholder="0"
                      />
                    </FormControl>
                    <FormDescription>
                      {isOther
                        ? "All installments, with markup."
                        : "What you repay, with markup."}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {isOther ? (
                <ReadOnlyField
                  id="loan-total-cost"
                  label="Total cost"
                  value={totalCost === null ? "" : formatMoney(totalCost)}
                  hint="Advance + total payable."
                  numeric
                />
              ) : null}
              <div data-slot="form-item" className="grid content-start gap-2">
                <span className="text-sm font-medium">Plan length</span>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex min-h-8 items-center rounded-lg border border-input bg-transparent focus-within:border-ring dark:bg-input/30">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={50}
                      step={1}
                      value={tenure.years}
                      onChange={(e) => setTenurePart("years", e.target.value)}
                      placeholder="0"
                      aria-label="Plan years"
                      className="h-8 min-w-0 flex-1 bg-transparent pl-2.5 text-base tabular-nums outline-none placeholder:text-muted-foreground md:text-sm"
                    />
                    <span className="shrink-0 pr-2.5 text-xs text-muted-foreground">
                      years
                    </span>
                  </div>
                  <div className="flex min-h-8 items-center rounded-lg border border-input bg-transparent focus-within:border-ring dark:bg-input/30">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={11}
                      step={1}
                      value={tenure.months}
                      onChange={(e) => setTenurePart("months", e.target.value)}
                      placeholder="0"
                      aria-label="Plan months"
                      className="h-8 min-w-0 flex-1 bg-transparent pl-2.5 text-base tabular-nums outline-none placeholder:text-muted-foreground md:text-sm"
                    />
                    <span className="shrink-0 pr-2.5 text-xs text-muted-foreground">
                      months
                    </span>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  {count
                    ? `${count} monthly installments`
                    : "Blank = total ÷ installment."}
                </p>
                <FormField
                  control={form.control}
                  name="totalInstallments"
                  render={() => <FormMessage />}
                />
              </div>
              <FormField
                control={form.control}
                name="installmentAmount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Monthly installment (EMI)</FormLabel>
                    <FormControl>
                      <MoneyInput
                        value={field.value}
                        onChange={(v) => {
                          emiTouched.current = true;
                          field.onChange(v);
                        }}
                        onBlur={field.onBlur}
                        ref={field.ref}
                        placeholder="0"
                      />
                    </FormControl>
                    <FormDescription>
                      {payable > 0 && count
                        ? `Suggested: ${formatMoney(round2(payable / count))} (total ÷ ${count})`
                        : "What you pay every month."}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="installmentDay"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Installment day</FormLabel>
                    <FormControl>
                      <SearchableSelect
                        value={
                          typeof field.value === "number" &&
                          Number.isFinite(field.value)
                            ? String(field.value)
                            : ""
                        }
                        onValueChange={(v) => field.onChange(Number(v))}
                        placeholder="Day of month"
                        searchPlaceholder="Type a day…"
                        options={DAYS.map((d) => ({
                          value: String(d),
                          label: String(d),
                        }))}
                      />
                    </FormControl>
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
              <ReadOnlyField
                id="loan-remaining-balance"
                label="Remaining balance"
                value={
                  remainingBalance === null ? "" : formatMoney(remainingBalance)
                }
                hint={
                  isEdit
                    ? "Total payable minus what you have paid so far."
                    : "Nothing paid yet, so this equals the total payable."
                }
                numeric
              />
              <ReadOnlyField
                id="loan-months-remaining"
                label="Months remaining"
                value={
                  monthsRemaining === null
                    ? ""
                    : `${monthsRemaining} ${monthsRemaining === 1 ? "month" : "months"}`
                }
                hint={
                  isEdit
                    ? `${initial!.paidInstallments} of ${initial!.totalInstallments} installments paid.`
                    : "Installments still to pay."
                }
              />
              <div className="sm:col-span-2">
                <SchedulePreview preview={preview} />
              </div>
            </FormSection>
          )}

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

function blankValues(borrowerName?: string): LoanInput {
  return {
    lenderName: "",
    loanType: "bank",
    bankCode: null,
    borrowerName: borrowerName ?? "",
    title: "",
    principalAmount: Number.NaN,
    advanceAmount: Number.NaN,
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
    bankCode: (ALL_LENDERS.some((b) => b.code === loan.bankCode)
      ? loan.bankCode
      : null) as LoanInput["bankCode"],
    borrowerName: loan.borrowerName ?? "",
    title: loan.title ?? "",
    principalAmount: loan.principalAmount,
    advanceAmount: loan.advanceAmount > 0 ? loan.advanceAmount : Number.NaN,
    totalPayable: loan.totalPayable,
    installmentAmount: loan.installmentAmount,
    installmentDay: loan.installmentDay,
    startDate: loan.startDate,
    totalInstallments: loan.totalInstallments,
    notes: loan.notes ?? "",
  };
}

function tenureFromCount(count: number): { years: string; months: string } {
  const years = Math.floor(count / 12);
  const months = count % 12;
  return {
    years: years ? String(years) : "",
    months: months ? String(months) : "",
  };
}

function FormSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-1 w-full border-b pb-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {title}
      </legend>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function ReadOnlyField({
  id,
  label,
  value,
  hint,
  numeric = false,
  className,
}: {
  id: string;
  label: string;
  value: string;
  hint?: string;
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
        placeholder="—"
        className={cn(
          "bg-muted/50 text-muted-foreground",
          numeric && "tabular-nums",
          className,
        )}
      />
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

type Preview =
  | { count: number; regular: number; last: number; lastDue: string }
  | { error: string }
  | null;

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
  if (
    !(payable > 0) ||
    !(installment > 0) ||
    !(day >= 1 && day <= 31) ||
    !v.startDate ||
    !isValidISODate(v.startDate)
  )
    return null;
  if (installment > payable)
    return { error: "Installment cannot exceed the total payable." };
  const explicit =
    typeof v.count === "number" && Number.isFinite(v.count) && v.count >= 1
      ? Math.floor(v.count)
      : null;
  const count = explicit ?? Math.max(1, Math.ceil(payable / installment));
  const regular = round2(installment);
  const last = round2(payable - regular * (count - 1));
  if (last <= 0)
    return {
      error:
        "Installment × number of installments exceeds the total payable. Reduce one of them.",
    };
  const rollover = addMonthsClamped(v.startDate, 0, day) < v.startDate ? 1 : 0;
  return {
    count,
    regular,
    last,
    lastDue: addMonthsClamped(v.startDate, rollover + count - 1, day),
  };
}

function SchedulePreview({ preview }: { preview: Preview }) {
  if (!preview) {
    return (
      <p className="text-xs text-muted-foreground">
        Enter the total payable, installment amount, day and start date to
        preview the schedule.
      </p>
    );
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
      {preview.count} {preview.count === 1 ? "installment" : "installments"} of{" "}
      <Money value={preview.regular} tone="neutral" />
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
