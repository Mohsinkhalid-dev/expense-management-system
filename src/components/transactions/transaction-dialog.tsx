"use client";

import { useEffect, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { createTransaction, updateTransaction } from "@/lib/actions/transactions";
import { transactionInputSchema, type TransactionInput, type TransactionValues } from "@/lib/validations/transactions";
import type { TransactionDto } from "@/lib/queries/transactions";
import { todayISO } from "@/lib/dates";
import { ResponsiveDialog } from "@/components/shared/responsive-dialog";
import { MoneyInput } from "@/components/shared/money-input";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

import type { CategoryOption } from "@/lib/category-options";
import { applyFieldErrors } from "@/lib/forms";
export type { CategoryOption };
export { applyFieldErrors };

export function TransactionDialog({
  open,
  onOpenChange,
  type,
  options,
  initial,
  defaultCategoryId,
  title,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: "income" | "expense";
  options: CategoryOption[];
  /** When set, the dialog edits this transaction. */
  initial?: TransactionDto | null;
  defaultCategoryId?: string;
  title?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const isEdit = Boolean(initial);

  const form = useForm<TransactionInput, unknown, TransactionValues>({
    resolver: zodResolver(transactionInputSchema),
    defaultValues: blankValues(type, defaultCategoryId ?? options[0]?.id ?? ""),
  });

  const firstOptionId = defaultCategoryId ?? options[0]?.id ?? "";
  const resetKey = `${initial?.id ?? "new"}:${type}:${firstOptionId}`;
  useEffect(() => {
    if (!open) return;
    const values: TransactionInput = initial
      ? {
          type: initial.type,
          categoryId: initial.category?.id ?? "",
          amount: initial.amount,
          date: initial.date,
          description: initial.description ?? "",
          notes: initial.notes ?? "",
        }
      : blankValues(type, firstOptionId);
    form.reset(values);
    // Reset only when the dialog opens or targets a different record — not on every
    // server re-render (array props get new identities and would wipe typed input).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, resetKey]);

  function onSubmit(values: TransactionValues) {
    startTransition(async () => {
      const result = initial ? await updateTransaction(initial.id, values) : await createTransaction(values);
      if (!result.ok) {
        applyFieldErrors(form, result.fieldErrors);
        toast.error(result.error);
        return;
      }
      toast.success(isEdit ? "Entry updated" : type === "income" ? "Income added" : "Expense added");
      onOpenChange(false);
      router.refresh();
    });
  }

  const groups = groupOptions(options);
  const selectedCategoryId = useWatch({ control: form.control, name: "categoryId" });
  const selectedName = options.find((o) => o.id === selectedCategoryId)?.name;
  const descriptionRequired = type === "income" && selectedName !== undefined && selectedName !== "Salary";

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title ?? (isEdit ? "Edit entry" : type === "income" ? "Add income" : "Add expense")}
      description={isEdit ? undefined : "Amounts are in Pakistani Rupees."}
      footer={
        <div className="flex w-full gap-2 sm:justify-end">
          <Button type="button" variant="outline" className="flex-1 sm:flex-none" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          {options.length > 0 ? (
            <SubmitButton form="transaction-form" pending={pending} className="flex-1 sm:flex-none">
              {isEdit ? "Save changes" : "Add"}
            </SubmitButton>
          ) : null}
        </div>
      }
    >
      {options.length === 0 ? (
        <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
          There is no {type} category yet. Create one under{" "}
          <Link href="/settings" className="font-medium text-link hover:underline" onClick={() => onOpenChange(false)}>
            Settings → Categories
          </Link>{" "}
          and come back.
        </p>
      ) : (
      <Form {...form}>
        <form id="transaction-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField
            control={form.control}
            name="amount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Amount</FormLabel>
                <FormControl>
                  <MoneyInput value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} placeholder="0" autoFocus />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="categoryId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Category</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select a category" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {groups.map((g) =>
                      g.label ? (
                        <SelectGroup key={g.label}>
                          <SelectLabel>{g.label}</SelectLabel>
                          {g.items.map((o) => (
                            <SelectItem key={o.id} value={o.id}>
                              {o.name}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      ) : (
                        g.items.map((o) => (
                          <SelectItem key={o.id} value={o.id}>
                            {o.name}
                          </SelectItem>
                        ))
                      ),
                    )}
                  </SelectContent>
                </Select>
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
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Description{descriptionRequired ? "" : " (optional)"}
                </FormLabel>
                <FormControl>
                  <Input
                    placeholder={type === "income" ? (descriptionRequired ? "Where did this income come from?" : "e.g. November salary") : "e.g. Lunch at office"}
                    {...field}
                    value={field.value ?? ""}
                  />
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
                  <Textarea rows={2} {...field} value={field.value ?? ""} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </form>
      </Form>
      )}
    </ResponsiveDialog>
  );
}

function blankValues(type: "income" | "expense", categoryId: string): TransactionInput {
  return { type, categoryId, amount: Number.NaN, date: todayISO(), description: "", notes: "" };
}

function groupOptions(options: CategoryOption[]) {
  const map = new Map<string | undefined, CategoryOption[]>();
  for (const o of options) {
    const list = map.get(o.group) ?? [];
    list.push(o);
    map.set(o.group, list);
  }
  return [...map.entries()].map(([label, items]) => ({ label, items }));
}
