"use client";

import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { toast } from "sonner";
import { createCommittee, updateCommittee } from "@/lib/actions/committees";
import { committeeInputSchema, type CommitteeInput, type CommitteeValues } from "@/lib/validations/committees";
import type { CommitteeDto } from "@/lib/queries/committees";
import { isValidISODate, periodFromISO, shiftPeriod, todayISO } from "@/lib/dates";
import { round2 } from "@/lib/money";
import { ResponsiveDialog } from "@/components/shared/responsive-dialog";
import { MoneyInput } from "@/components/shared/money-input";
import { NumberInput } from "@/components/shared/number-input";
import { Money } from "@/components/shared/money";
import { SubmitButton } from "@/components/shared/submit-button";
import { applyFieldErrors } from "@/lib/forms";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { monthLabel } from "./format";

/** US6.1 AC1: the contribution is pre-filled with Rs 30,000 and stays editable. */
export const DEFAULT_CONTRIBUTION = 30_000;

export function CommitteeDialog({
  open,
  onOpenChange,
  initial,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When set, the dialog edits this committee. */
  initial?: CommitteeDto | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const isEdit = Boolean(initial);
  // True while "Total months" only mirrors "Members" (it stops once the user edits it directly).
  const monthsFollowMembers = useRef(false);

  const form = useForm<CommitteeInput, unknown, CommitteeValues>({
    resolver: zodResolver(committeeInputSchema),
    defaultValues: blankValues(),
  });

  useEffect(() => {
    if (!open) return;
    monthsFollowMembers.current = false;
    form.reset(initial ? toInput(initial) : blankValues());
  }, [open, initial, form]);

  const contribution = useWatch({ control: form.control, name: "monthlyContribution" });
  const totalMonths = useWatch({ control: form.control, name: "totalMonths" });
  const startDate = useWatch({ control: form.control, name: "startDate" });

  const amount = typeof contribution === "number" && Number.isFinite(contribution) && contribution > 0 ? contribution : null;
  const months = typeof totalMonths === "number" && Number.isInteger(totalMonths) && totalMonths > 0 ? totalMonths : null;
  const endLabel =
    months && typeof startDate === "string" && isValidISODate(startDate)
      ? monthLabel(shiftPeriod(periodFromISO(startDate), months - 1))
      : null;
  const contributionChanged = isEdit && initial && amount !== null && amount !== initial.monthlyContribution;

  function onSubmit(values: CommitteeValues) {
    startTransition(async () => {
      const result = initial ? await updateCommittee(initial.id, values) : await createCommittee(values);
      if (!result.ok) {
        applyFieldErrors(form, result.fieldErrors);
        toast.error(result.error);
        return;
      }
      toast.success(isEdit ? "Committee updated" : "Committee added");
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? "Edit committee" : "Add committee"}
      description={
        isEdit ? undefined : (
          <>
            Monthly contribution is pre-filled with <Money value={DEFAULT_CONTRIBUTION} tone="neutral" />; change it if your committee differs.
          </>
        )
      }
      className="sm:max-w-lg"
      footer={
        <div className="flex w-full gap-2 sm:justify-end">
          <Button type="button" variant="outline" className="flex-1 sm:flex-none" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <SubmitButton form="committee-form" pending={pending} className="flex-1 sm:flex-none">
            {isEdit ? "Save changes" : "Add"}
          </SubmitButton>
        </div>
      }
    >
      <Form {...form}>
        <form id="committee-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Name</FormLabel>
                <FormControl>
                  <Input placeholder="e.g. Office committee" maxLength={120} {...field} value={field.value ?? ""} autoFocus />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="monthlyContribution"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Monthly contribution</FormLabel>
                <FormControl>
                  <MoneyInput value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} placeholder="30000" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          {contributionChanged ? (
            <Alert>
              <Info aria-hidden />
              <AlertDescription>Only unpaid months change; paid months keep the amount actually paid.</AlertDescription>
            </Alert>
          ) : null}
          <div className="grid grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="membersCount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Members <span className="font-normal text-muted-foreground">(optional)</span>
                  </FormLabel>
                  <FormControl>
                    <NumberInput
                      min={1}
                      max={500}
                      step={1}
                      placeholder="12"
                      value={field.value}
                      onChange={(v) => {
                        field.onChange(v);
                        const current = form.getValues("totalMonths");
                        const empty = current === null || current === undefined || Number.isNaN(current);
                        if (empty || monthsFollowMembers.current) {
                          form.setValue("totalMonths", v, { shouldDirty: true, shouldValidate: form.formState.isSubmitted });
                          monthsFollowMembers.current = true;
                        }
                      }}
                      onBlur={field.onBlur}
                      ref={field.ref}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="totalMonths"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Total months <span className="font-normal text-muted-foreground">(optional)</span>
                  </FormLabel>
                  <FormControl>
                    <NumberInput
                      min={1}
                      max={120}
                      step={1}
                      placeholder="12"
                      value={field.value}
                      onChange={(v) => {
                        monthsFollowMembers.current = false;
                        field.onChange(v);
                      }}
                      onBlur={field.onBlur}
                      ref={field.ref}
                    />
                  </FormControl>
                  <FormDescription>Defaults to the members count. Leave empty for an open-ended committee.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="startDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Start date</FormLabel>
                  <FormControl>
                    <Input type="date" max="2100-12-31" {...field} value={field.value ?? ""} />
                  </FormControl>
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
                    <NumberInput min={1} max={31} step={1} placeholder="1–31" value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <FormField
            control={form.control}
            name="payoutDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Payout date <span className="font-normal text-muted-foreground">(optional)</span>
                </FormLabel>
                <FormControl>
                  <Input type="date" max="2100-12-31" {...field} value={field.value ?? ""} />
                </FormControl>
                <FormDescription>The month you receive the pooled amount.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="notes"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Notes <span className="font-normal text-muted-foreground">(optional)</span>
                </FormLabel>
                <FormControl>
                  <Textarea rows={2} maxLength={1000} {...field} value={field.value ?? ""} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground" aria-live="polite">
            {amount === null ? (
              "Enter a monthly contribution to see the total commitment."
            ) : months ? (
              <>
                {months} months · total{" "}
                <Money value={round2(amount * months)} tone="neutral" className="font-medium text-foreground" />
                {endLabel ? ` · ends ${endLabel}` : null}
              </>
            ) : (
              <>
                Open-ended · <Money value={amount} tone="neutral" className="font-medium text-foreground" /> every month
              </>
            )}
          </p>
        </form>
      </Form>
    </ResponsiveDialog>
  );
}

function blankValues(): CommitteeInput {
  return {
    name: "",
    monthlyContribution: DEFAULT_CONTRIBUTION,
    totalMonths: Number.NaN,
    membersCount: Number.NaN,
    startDate: todayISO(),
    dueDay: Number.NaN,
    payoutDate: "",
    notes: "",
  };
}

function toInput(c: CommitteeDto): CommitteeInput {
  return {
    name: c.name,
    monthlyContribution: c.monthlyContribution,
    totalMonths: c.totalMonths ?? Number.NaN,
    membersCount: c.membersCount ?? Number.NaN,
    startDate: c.startDate,
    dueDay: c.dueDay,
    payoutDate: c.payoutDate ?? "",
    notes: c.notes ?? "",
  };
}
