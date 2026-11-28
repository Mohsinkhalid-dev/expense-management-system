"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw, Upload } from "lucide-react";
import { toast } from "sonner";
import { confirmDocument, createUploadTarget } from "@/lib/actions/credit-cards";
import { MAX_PDF_BYTES } from "@/lib/validations/credit-cards";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export type UploadStep = "preparing" | "uploading" | "attaching";

export const UPLOAD_STEP_LABEL: Record<UploadStep, string> = {
  preparing: "Preparing upload…",
  uploading: "Uploading PDF…",
  attaching: "Attaching to statement…",
};

export const PDF_ACCEPT = "application/pdf,.pdf";

/** Client-side guard mirroring `uploadTargetSchema`; returns a message or null when the file is fine. */
export function validatePdf(file: File): string | null {
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (!isPdf) return "Only PDF files are accepted";
  if (file.size === 0) return "This file is empty";
  if (file.size > MAX_PDF_BYTES) return "File is larger than 10 MB";
  return null;
}

/**
 * Three-step save (ARCHITECTURE §7.8): signed upload target → direct browser upload to Storage →
 * confirm the document row. Replacing an existing PDF is handled server-side by `confirmDocument`.
 */
export async function uploadStatementPdf(
  statementId: string,
  file: File,
  onStep?: (step: UploadStep) => void,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const invalid = validatePdf(file);
  if (invalid) return { ok: false, error: invalid };

  onStep?.("preparing");
  const target = await createUploadTarget({ statementId, fileName: file.name, sizeBytes: file.size, mimeType: "application/pdf" });
  if (!target.ok) return { ok: false, error: target.error };

  onStep?.("uploading");
  const { error } = await createClient()
    .storage.from("documents")
    .uploadToSignedUrl(target.data.path, target.data.token, file, { contentType: "application/pdf" });
  if (error) return { ok: false, error: "The PDF couldn't be uploaded. Check your connection and try again." };

  onStep?.("attaching");
  const confirmed = await confirmDocument({ statementId, storagePath: target.data.path, fileName: file.name, sizeBytes: file.size });
  if (!confirmed.ok) return { ok: false, error: confirmed.error };

  return { ok: true };
}

/** Icon button that uploads (or replaces) the PDF of one statement, with step feedback in a toast. */
export function UploadStatementButton({
  statementId,
  periodLabel,
  hasDocument,
  className,
}: {
  statementId: string;
  periodLabel: string;
  hasDocument: boolean;
  className?: string;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<UploadStep | null>(null);
  const busy = step !== null;
  const label = hasDocument ? `Replace PDF for ${periodLabel}` : `Upload PDF for ${periodLabel}`;
  const Icon = hasDocument ? RefreshCw : Upload;

  async function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow picking the same file again after a failure
    if (!file) return;
    const invalid = validatePdf(file);
    if (invalid) {
      toast.error(invalid);
      return;
    }
    const toastId = toast.loading(UPLOAD_STEP_LABEL.preparing);
    setStep("preparing");
    const result = await uploadStatementPdf(statementId, file, (s) => {
      setStep(s);
      toast.loading(UPLOAD_STEP_LABEL[s], { id: toastId });
    });
    setStep(null);
    if (!result.ok) {
      toast.error(result.error, { id: toastId });
      return;
    }
    toast.success(hasDocument ? "PDF replaced" : "PDF attached", { id: toastId });
    router.refresh();
  }

  const text = busy ? UPLOAD_STEP_LABEL[step] : label;

  return (
    <>
      <input ref={inputRef} type="file" accept={PDF_ACCEPT} className="hidden" tabIndex={-1} aria-hidden onChange={onFileChange} />
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn("size-8", className)}
            aria-label={text}
            aria-busy={busy}
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Icon className="size-4" aria-hidden />}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{text}</TooltipContent>
      </Tooltip>
    </>
  );
}
