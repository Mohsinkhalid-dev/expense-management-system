"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Submit button that also blocks synchronous repeat clicks (triple-tap, scripted clicks)
 * before React has re-rendered with `pending`. The lock clears when the pending transition
 * ends, or after 400 ms if the submit never became pending (e.g. client-side validation failed).
 */
export function SubmitButton({
  pending = false,
  children,
  onClick,
  disabled,
  ...props
}: React.ComponentProps<typeof Button> & { pending?: boolean }) {
  const lockRef = useRef(false);
  const sawPending = useRef(false);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    if (!locked) return;
    if (pending) {
      sawPending.current = true;
      return;
    }
    const t = setTimeout(
      () => {
        lockRef.current = false;
        sawPending.current = false;
        setLocked(false);
      },
      sawPending.current ? 0 : 400,
    );
    return () => clearTimeout(t);
  }, [locked, pending]);

  return (
    <Button
      type="submit"
      disabled={pending || locked || disabled}
      onClick={(e) => {
        if (lockRef.current) {
          e.preventDefault();
          return;
        }
        lockRef.current = true;
        setLocked(true);
        onClick?.(e);
      }}
      {...props}
    >
      {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
      {children}
    </Button>
  );
}
