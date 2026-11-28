"use client";

import { useEffect, useState } from "react";
import { ExternalLink, FileText, Loader2 } from "lucide-react";
import { ResponsiveDialog } from "@/components/shared/responsive-dialog";
import { Button } from "@/components/ui/button";
import { formatBytes } from "./format";

export type PreviewDocument = { id: string; fileName: string; sizeBytes: number; periodLabel: string };

type Status = "loading" | "ready" | "failed";

/** Spinner is replaced by the "Open in new tab" fallback after this long (DESIGN §10 note 10). */
const LOAD_TIMEOUT_MS = 8000;

/** iOS Safari cannot render PDFs inside an iframe reliably; go straight to the fallback there. */
function isIosSafari(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

/**
 * Inline PDF preview. The iframe points at `/api/documents/[id]`, which checks ownership and
 * 302s to a 60-second signed URL — nothing about the file ever appears in our own URLs.
 */
export function PdfPreviewDialog({
  document,
  open,
  onOpenChange,
}: {
  document: PreviewDocument | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  // Status is keyed by the open document so it resets without an effect (same pattern as BankLogo).
  const key = open && document ? document.id : null;
  const [state, setState] = useState<{ key: string | null; status: Status }>({ key: null, status: "loading" });
  if (state.key !== key) setState({ key, status: isIosSafari() ? "failed" : "loading" });
  const status = state.key === key ? state.status : "loading";

  useEffect(() => {
    if (!key || status !== "loading") return;
    const timer = window.setTimeout(() => setState((s) => (s.key === key && s.status === "loading" ? { key, status: "failed" } : s)), LOAD_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [key, status]);

  const href = document ? `/api/documents/${document.id}` : undefined;

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={document ? `Statement · ${document.periodLabel}` : "Statement PDF"}
      description={document ? `${document.fileName} · ${formatBytes(document.sizeBytes)}` : undefined}
      className="sm:max-w-4xl"
      footer={
        <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => onOpenChange(false)}>
          Close
        </Button>
      }
    >
      {document ? (
        <div className="flex flex-col gap-3">
          <div className="flex justify-end">
            <Button asChild variant="outline" size="sm">
              <a href={href} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="size-3.5" aria-hidden />
                Open in new tab
              </a>
            </Button>
          </div>
          <div className="relative h-[60dvh] overflow-hidden rounded-lg border bg-muted">
            {status === "failed" ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
                <FileText className="size-10 text-muted-foreground" strokeWidth={1.5} aria-hidden />
                <p className="text-base font-semibold">Preview isn&apos;t available on this device</p>
                <p className="text-sm text-muted-foreground">Open the PDF in your browser&apos;s viewer instead.</p>
                <Button asChild className="mt-2">
                  <a href={href} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="size-4" aria-hidden />
                    Open PDF
                  </a>
                </Button>
              </div>
            ) : (
              <>
                {key ? (
                  <iframe
                    src={href}
                    title={`${document.fileName} preview`}
                    className="size-full"
                    onLoad={() => setState((s) => (s.key === key ? { key, status: "ready" } : s))}
                  />
                ) : null}
                {status === "loading" ? (
                  <div className="absolute inset-0 flex items-center justify-center bg-muted" role="status">
                    <Loader2 className="size-6 animate-spin text-muted-foreground" aria-hidden />
                    <span className="sr-only">Loading PDF preview</span>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      ) : null}
    </ResponsiveDialog>
  );
}
