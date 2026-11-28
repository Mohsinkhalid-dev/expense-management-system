"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { bankLogoSources, bankMonogram, getBank } from "@/lib/banks";

/**
 * Shows the bank's logo, trying local assets first, then free favicon services, and finally a
 * brand-coloured monogram. Never shows a broken image.
 */
export function BankLogo({
  bankCode,
  size = 40,
  className,
  rounded = "rounded-lg",
}: {
  bankCode: string;
  size?: number;
  className?: string;
  rounded?: string;
}) {
  const bank = useMemo(() => getBank(bankCode), [bankCode]);
  const sources = useMemo(() => bankLogoSources(bank), [bank]);
  // Reset the source index when the bank changes (derived-state pattern, no effect needed).
  const [state, setState] = useState({ code: bankCode, index: 0 });
  if (state.code !== bankCode) setState({ code: bankCode, index: 0 });
  const index = state.code === bankCode ? state.index : 0;
  const setIndex = (next: (i: number) => number) => setState((s) => ({ code: bankCode, index: next(s.index) }));

  const src = sources[index];
  const style = { width: size, height: size } as const;

  if (!src) {
    return (
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center font-semibold text-white",
          rounded,
          className,
        )}
        style={{ ...style, backgroundColor: bank.color, fontSize: Math.max(10, size * 0.32) }}
        aria-label={bank.name}
        title={bank.name}
      >
        {bankMonogram(bank)}
      </span>
    );
  }

  return (
    <span
      className={cn("inline-flex shrink-0 items-center justify-center overflow-hidden bg-white", rounded, className)}
      style={style}
      title={bank.name}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={bank.name}
        width={size}
        height={size}
        loading="lazy"
        referrerPolicy="no-referrer"
        className="size-full object-contain p-1"
        onError={() => setIndex((i) => i + 1)}
        ref={(el) => {
          // A server-rendered <img> can fail before React hydrates (the error event is lost);
          // catch that case on mount and move on to the next source.
          if (el && el.complete && el.naturalWidth === 0 && el.getAttribute("src") === src) setIndex((i) => i + 1);
        }}
      />
    </span>
  );
}
