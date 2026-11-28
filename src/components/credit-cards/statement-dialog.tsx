"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FileText, X } from "lucide-react";
import { toast } from "sonner";
import { createStatement, updateStatement } from "@/lib/actions/credit-cards";
import { statementInputSchema, type StatementInput, type StatementValues } from "@/lib/validations/credit-cards";
import type { CardDto, StatementDto } from "@/lib/queries/credit-cards";
import { MONTH_NAMES, currentPeriod, dateForDay, type Period } from "@/lib/dates";
import { ResponsiveDialog } from "@/components/shared/responsive-dialog";
import { MoneyInput } from "@/components/shared/money-input";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { applyFieldErrors } from "@/lib/forms";
import { PDF_ACCEPT, UPLOAD_STEP_LABEL, uploadStatementPdf, validatePdf, type UploadStep } from "./upload-statement-button";
import { cardTitle, formatBytes } from "./format";

export function StatementDialog({
  open,
  onOpenChange,
  card,
  initial,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  card: CardDto;
  /** When set, the dialog edits this statement. */
  initial?: StatementDto | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [step, setStep] = useState<UploadStep | null>(null);
  const fileInputId = useId();
  const isEdit = Boolean(initial);

  const form = useForm<StatementInput, unknown, StatementValues>({
    resolver: zodResolver(statementInputSchema),
    defaultValues: blankValues(card),
  });

  useEffect(() => {
    if (!open) return;
    form.reset(initial ? fromStatement(initial) : blankValues(card));
  }, [open, initial, card, form]);

  function handleOpenChange(next: boolean) {
    if (!next) {
      setFile(null);
      setFileError(null);
    }
    onOpenChange(next);
  }

  /** Statement/due dates follow the chosen period until the user edits them (US4.4 AC2). */
  function onPeriodChange(month: number, year: number) {
    form.setValue("periodMonth", month, { shouldDirty: true });
    form.setValue("periodYear", year, { shouldDirty: true });
    form.clearErrors(["periodMonth", "periodYear"]);
    if (initial) return;
    const period: Period = { month, year };
    const dirty = form.formState.dirtyFields;
    if (!dirty.statementDate) form.setValue("statementDate", dateForDay(period, card.billingDay));
    if (!dirty.dueDate) form.setValue("dueDate", dateForDay(period, card.dueDay));
  }

  function pickFile(next: File | null) {
    if (!next) {
      setFile(null);
      setFileError(null);
      return;
    }
    const invalid = validatePdf(next);
    setFileError(invalid);
    setFile(invalid ? null : next);
  }

  function onSubmit(values: StatementValues) {
    startTransition(async () => {
      let statementId: string;
      if (initial) {
        const result = await updateStatement(initial.id, values);
        if (!result.ok) {
          applyFieldErrors(form, result.fieldErrors);
          toast.error(result.error);
          return;
        }
        statementId = initial.id;
      } else {
        const result = await createStatement(values);
        if (!result.ok) {
          applyFieldErrors(form, result.fieldErrors);
          toast.error(result.error);
          return;
        }
        statementId = result.data.id;
      }

      if (file) {
        const upload = await uploadStatementPdf(statementId, file, setStep);
        setStep(null);
        if (!upload.ok) {
          // The row is saved; the list shows an Upload icon so the user can retry from there.
          toast.error(`The statement was saved but the PDF didn't upload (${upload.error}). Use the upload icon on the statement to try again.`);
          handleOpenChange(false);
          router.refresh();
          return;
        }
      }

      toast.success(isEdit ? "Statement updated" : file ? "Statement added with its PDF" : "Statement added");
      handleOpenChange(false);
      router.refresh();
    });
  }

  const now = currentPeriod();
  const years: number[] = [];
  for (let y = now.year + 1; y >= now.year - 5; y--) years.push(y);
  const selectedYear = useWatch({ control: form.control, name: "periodYear" });
  if (Number.isInteger(selectedYear) && !years.includes(selectedYear)) years.push(selectedYear);
  years.sort((a, b) => b - a);

  const submitLabel = pending && step ? UPLOAD_STEP_LABEL[step] : pending ? "Saving…" : isEdit ? "Save changes" : "Add statement";

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={handleOpenChange}
      title={isEdit ? "Edit statement" : "Add statement"}
      description={cardTitle(card)}
      className="sm:max-w-lg"
      footer={
        <div className="flex w-full gap-2 sm:justify-end">
          <Button type="button" variant="outline" className="flex-1 sm:flex-none" onClick={() => handleOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <SubmitButton form="statement-form" pending={pending} className="flex-1 sm:flex-none">
            {submitLabel}
          </SubmitButton>
        </div>
      }
    >
      <Form {...form}>
        <form id="statement-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="periodMonth"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Period month</FormLabel>
                  <Select value={String(field.value)} onValueChange={(v) => onPeriodChange(Number(v), form.getValues("periodYear"))}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Month" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {MONTH_NAMES.map((name, i) => (
                        <SelectItem key={name} value={String(i + 1)}>
                          {name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="periodYear"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Year</FormLabel>
                  <Select value={String(field.value)} onValueChange={(v) => onPeriodChange(form.getValues("periodMonth"), Number(v))}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Year" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {years.map((y) => (
                        <SelectItem key={y} value={String(y)}>
                          {y}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="statementDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Statement date</FormLabel>
                  <FormControl>
                    <Input type="date" max="2100-12-31" {...field} value={field.value ?? ""} />
                  </FormControl>
                  <FormDescription>Defaults to the card&apos;s billing day.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="dueDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Due date</FormLabel>
                  <FormControl>
                    <Input type="date" max="2100-12-31" {...field} value={field.value ?? ""} />
                  </FormControl>
                  <FormDescription>Defaults to the card&apos;s due day.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="totalDue"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Total due</FormLabel>
                  <FormControl>
                    <MoneyInput value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} placeholder="0" autoFocus />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="minimumDue"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Minimum due (optional)</FormLabel>
                  <FormControl>
                    <MoneyInput value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} placeholder="0" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="syncOutstanding"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between gap-4 rounded-lg border p-3">
                <div className="space-y-0.5">
                  <FormLabel>Set card outstanding to this statement</FormLabel>
                  <FormDescription>Turn off if you have already paid part of it or track the balance yourself.</FormDescription>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} aria-label="Set card outstanding to this statement" />
                </FormControl>
              </FormItem>
            )}
          />

          {/* PDF (optional) — uploaded after the row is saved, see onSubmit */}
          <div className="grid gap-2">
            <p className="text-sm font-medium">Statement PDF (optional)</p>
            {file ? (
              <div className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
                <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{file.name}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{formatBytes(file.size)}</span>
                <Button type="button" variant="ghost" size="icon" className="-mr-1 size-8" aria-label="Remove file" onClick={() => pickFile(null)} disabled={pending}>
                  <X className="size-4" />
                </Button>
              </div>
            ) : (
              <label
                htmlFor={fileInputId}
                className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-input p-5 text-center text-sm transition-colors hover:bg-muted/50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  pickFile(e.dataTransfer.files?.[0] ?? null);
                }}
              >
                <FileText className="size-6 text-muted-foreground" aria-hidden />
                <span>Choose a PDF or drop it here</span>
                <span className="text-xs text-muted-foreground">PDF only · up to 10 MB · one PDF per statement</span>
                <input
                  id={fileInputId}
                  type="file"
                  accept={PDF_ACCEPT}
                  className="sr-only"
                  disabled={pending}
                  onChange={(e) => {
                    pickFile(e.target.files?.[0] ?? null);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
            {fileError ? (
              <p className="text-xs text-destructive" role="alert">
                {fileError}
              </p>
            ) : null}
            {initial?.document && !file ? (
              <p className="text-xs text-muted-foreground">
                Current file: {initial.document.fileName} ({formatBytes(initial.document.sizeBytes)}). Choosing a new one replaces it.
              </p>
            ) : null}
          </div>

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

function blankValues(card: CardDto): StatementInput {
  const period = currentPeriod();
  return {
    cardId: card.id,
    periodMonth: period.month,
    periodYear: period.year,
    statementDate: dateForDay(period, card.billingDay),
    dueDate: dateForDay(period, card.dueDay),
    totalDue: Number.NaN,
    minimumDue: Number.NaN,
    syncOutstanding: true,
    notes: "",
  };
}

function fromStatement(s: StatementDto): StatementInput {
  return {
    cardId: s.cardId,
    periodMonth: s.periodMonth,
    periodYear: s.periodYear,
    statementDate: s.statementDate,
    dueDate: s.dueDate,
    totalDue: s.totalDue,
    minimumDue: s.minimumDue ?? Number.NaN,
    syncOutstanding: true,
    notes: s.notes ?? "",
  };
}
