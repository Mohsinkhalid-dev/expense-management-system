"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { createGoal, updateGoal } from "@/lib/actions/savings";
import { savingsGoalInputSchema, type SavingsGoalInput, type SavingsGoalValues } from "@/lib/validations/savings";
import type { GoalDto } from "@/lib/queries/savings";
import { cn } from "@/lib/utils";
import { ResponsiveDialog } from "@/components/shared/responsive-dialog";
import { MoneyInput } from "@/components/shared/money-input";
import { SubmitButton } from "@/components/shared/submit-button";
import { applyFieldErrors } from "@/lib/forms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { DEFAULT_GOAL_COLOR, GOAL_COLORS } from "./goal-colors";

export function GoalDialog({
  open,
  onOpenChange,
  initial,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When set, the dialog edits this goal. */
  initial?: GoalDto | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const isEdit = Boolean(initial);

  const form = useForm<SavingsGoalInput, unknown, SavingsGoalValues>({
    resolver: zodResolver(savingsGoalInputSchema),
    defaultValues: blankValues(),
  });

  useEffect(() => {
    if (!open) return;
    const values: SavingsGoalInput = initial
      ? {
          name: initial.name,
          targetAmount: initial.targetAmount,
          deadline: initial.deadline ?? "",
          color: initial.color ?? DEFAULT_GOAL_COLOR,
          notes: initial.notes ?? "",
        }
      : blankValues();
    form.reset(values);
  }, [open, initial, form]);

  function onSubmit(values: SavingsGoalValues) {
    startTransition(async () => {
      const result = initial ? await updateGoal(initial.id, values) : await createGoal(values);
      if (!result.ok) {
        applyFieldErrors(form, result.fieldErrors);
        toast.error(result.error);
        return;
      }
      toast.success(isEdit ? "Goal updated" : "Goal created");
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? "Edit goal" : "New goal"}
      description={isEdit ? undefined : "Set a target and track deposits toward it."}
      footer={
        <div className="flex w-full gap-2 sm:justify-end">
          <Button type="button" variant="outline" className="flex-1 sm:flex-none" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <SubmitButton form="goal-form" pending={pending} className="flex-1 sm:flex-none">
            {isEdit ? "Save changes" : "Create goal"}
          </SubmitButton>
        </div>
      }
    >
      <Form {...form}>
        <form id="goal-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Name</FormLabel>
                <FormControl>
                  <Input placeholder="e.g. Emergency fund" maxLength={120} autoFocus {...field} value={field.value ?? ""} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="targetAmount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Target amount</FormLabel>
                <FormControl>
                  <MoneyInput value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} placeholder="0" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="deadline"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Deadline (optional)</FormLabel>
                <FormControl>
                  <Input type="date" max="2100-12-31" {...field} value={field.value ?? ""} />
                </FormControl>
                <FormDescription>Shown on the goal with the days left.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="color"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Colour</FormLabel>
                <FormControl>
                  <ColorSwatches value={field.value ?? DEFAULT_GOAL_COLOR} onChange={field.onChange} />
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
                  <Textarea rows={2} maxLength={1000} {...field} value={field.value ?? ""} />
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

function blankValues(): SavingsGoalInput {
  return { name: "", targetAmount: Number.NaN, deadline: "", color: DEFAULT_GOAL_COLOR, notes: "" };
}

/** Radio group of the eight chart colours; arrow keys move the selection like a native radio group. */
function ColorSwatches({
  value,
  onChange,
  ...rest
}: { value: string; onChange: (value: string) => void } & Omit<React.HTMLAttributes<HTMLDivElement>, "onChange">) {
  const index = Math.max(
    0,
    GOAL_COLORS.findIndex((c) => c.value === value),
  );

  function move(e: React.KeyboardEvent<HTMLButtonElement>, delta: number) {
    e.preventDefault();
    const next = (index + delta + GOAL_COLORS.length) % GOAL_COLORS.length;
    onChange(GOAL_COLORS[next].value);
    (e.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
  }

  return (
    <div role="radiogroup" className="flex flex-wrap gap-1" {...rest}>
      {GOAL_COLORS.map((c, i) => {
        const selected = i === index;
        return (
          <button
            key={c.value}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={c.label}
            title={c.label}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(c.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowDown") move(e, 1);
              else if (e.key === "ArrowLeft" || e.key === "ArrowUp") move(e, -1);
            }}
            className="group/swatch flex size-10 shrink-0 items-center justify-center rounded-full outline-none"
          >
            <span
              className={cn(
                "flex size-8 items-center justify-center rounded-full transition-[box-shadow] group-focus-visible/swatch:ring-3 group-focus-visible/swatch:ring-ring/50",
                selected && "ring-2 ring-ring ring-offset-2 ring-offset-background",
              )}
              style={{ backgroundColor: c.value }}
              aria-hidden
            >
              {selected ? <Check className="size-4 text-white" strokeWidth={3} /> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
