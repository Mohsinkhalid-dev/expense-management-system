"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDownToLine, ArrowUpFromLine, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { addContribution } from "@/lib/actions/savings";
import { contributionInputSchema, type ContributionInput, type ContributionValues } from "@/lib/validations/savings";
import type { GoalDto } from "@/lib/queries/savings";
import { todayISO } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { ResponsiveDialog } from "@/components/shared/responsive-dialog";
import { MoneyInput } from "@/components/shared/money-input";
import { Money } from "@/components/shared/money";
import { SubmitButton } from "@/components/shared/submit-button";
import { applyFieldErrors } from "@/lib/forms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

export type ContributionKind = "deposit" | "withdrawal";

const KINDS: { value: ContributionKind; label: string; icon: LucideIcon }[] = [
  { value: "deposit", label: "Deposit", icon: ArrowDownToLine },
  { value: "withdrawal", label: "Withdraw", icon: ArrowUpFromLine },
];

export function ContributionDialog({
  open,
  onOpenChange,
  goal,
  initialKind = "deposit",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal: GoalDto | null;
  initialKind?: ContributionKind;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const form = useForm<ContributionInput, unknown, ContributionValues>({
    resolver: zodResolver(contributionInputSchema),
    defaultValues: blankValues("", initialKind),
  });

  // Keyed on the id (not the object) so a background refresh does not wipe typed input.
  const goalId = goal?.id ?? "";
  useEffect(() => {
    if (!open || !goalId) return;
    form.reset(blankValues(goalId, initialKind));
  }, [open, goalId, initialKind, form]);

  const kind = useWatch({ control: form.control, name: "kind" });
  const isWithdrawal = kind === "withdrawal";

  function onSubmit(values: ContributionValues) {
    if (!goal) return;
    if (values.kind === "withdrawal" && values.amount > goal.currentAmount) {
      form.setError("amount", { type: "validate", message: "Cannot withdraw more than the current amount" });
      return;
    }
    startTransition(async () => {
      const result = await addContribution(values);
      if (!result.ok) {
        applyFieldErrors(form, result.fieldErrors);
        toast.error(result.error);
        return;
      }
      toast.success(
        values.kind === "deposit"
          ? `${formatMoney(values.amount)} added to ${goal.name}`
          : `${formatMoney(values.amount)} withdrawn from ${goal.name}`,
      );
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={goal ? (isWithdrawal ? `Withdraw from ${goal.name}` : `Add money to ${goal.name}`) : "Add money"}
      description="Amounts are in Pakistani Rupees."
      footer={
        <div className="flex w-full gap-2 sm:justify-end">
          <Button type="button" variant="outline" className="flex-1 sm:flex-none" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <SubmitButton form="contribution-form" pending={pending} className="flex-1 sm:flex-none">
            {isWithdrawal ? "Withdraw" : "Add money"}
          </SubmitButton>
        </div>
      }
    >
      <Form {...form}>
        <form id="contribution-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField
            control={form.control}
            name="kind"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Type</FormLabel>
                <FormControl>
                  <KindSwitch
                    value={field.value}
                    onChange={(next) => {
                      field.onChange(next);
                      form.clearErrors("amount");
                    }}
                  />
                </FormControl>
                <FormDescription>
                  {field.value === "withdrawal"
                    ? "Reduces the saved amount only; no income or expense is recorded."
                    : "Recorded as a Savings expense for the month."}
                </FormDescription>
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
                {isWithdrawal && goal ? (
                  <FormDescription>
                    Available: <Money value={goal.currentAmount} tone="neutral" />
                  </FormDescription>
                ) : null}
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="date"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Date</FormLabel>
                <FormControl>
                  <Input type="date" max="2100-12-31" {...field} value={field.value ?? ""} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="notes"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Notes (optional)</FormLabel>
                <FormControl>
                  <Textarea rows={2} maxLength={500} {...field} value={field.value ?? ""} />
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

function blankValues(goalId: string, kind: ContributionKind): ContributionInput {
  return { goalId, kind, amount: Number.NaN, date: todayISO(), notes: "" };
}

/** Segmented Deposit / Withdraw control (DESIGN §4.17) with radio-group keyboard behaviour. */
function KindSwitch({
  value,
  onChange,
  ...rest
}: { value: ContributionKind; onChange: (value: ContributionKind) => void } & Omit<React.HTMLAttributes<HTMLDivElement>, "onChange">) {
  const index = Math.max(
    0,
    KINDS.findIndex((k) => k.value === value),
  );

  function move(e: React.KeyboardEvent<HTMLButtonElement>, delta: number) {
    e.preventDefault();
    const next = (index + delta + KINDS.length) % KINDS.length;
    onChange(KINDS[next].value);
    (e.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
  }

  return (
    <div role="radiogroup" className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1" {...rest}>
      {KINDS.map((k, i) => {
        const selected = i === index;
        return (
          <button
            key={k.value}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(k.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowDown") move(e, 1);
              else if (e.key === "ArrowLeft" || e.key === "ArrowUp") move(e, -1);
            }}
            className={cn(
              "inline-flex h-9 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium whitespace-nowrap outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
              selected ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <k.icon className="size-4" aria-hidden />
            {k.label}
          </button>
        );
      })}
    </div>
  );
}
