"use client";

import { useEffect, useRef } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Submit button that ignores synchronous repeat clicks (triple-tap, scripted clicks) until the
 * pending transition ends — or for 400 ms if the submit never became pending (client-side
 * validation failed). The guard is a ref, never a `disabled` flip inside the click handler:
 * some Chrome builds cancel a form submission when the submit button is disabled before the
 * click's default action runs, which made every "Add" silently do nothing.
 */
export function SubmitButton({
  pending = false,
  children,
  onClick,
  disabled,
  ...props
}: React.ComponentProps<typeof Button> & { pending?: boolean }) {
  const lockRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (pending) {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = null;
      return;
    }
    lockRef.current = false;
  }, [pending]);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  return (
    <Button
      type="submit"
      disabled={pending || disabled}
      aria-busy={pending || undefined}
      onClick={(e) => {
        if (lockRef.current) {
          e.preventDefault();
          return;
        }
        lockRef.current = true;
        timerRef.current = setTimeout(() => {
          lockRef.current = false;
        }, 400);
        onClick?.(e);
      }}
      {...props}
    >
      {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
      {children}
    </Button>
  );
}
