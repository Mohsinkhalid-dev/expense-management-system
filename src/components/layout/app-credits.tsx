import { Copyright, Mail } from "lucide-react";
import { cn } from "@/lib/utils";
import { APP_INFO, copyrightYears } from "@/lib/app-info";

/**
 * Copyright + developer contact. `full` is three short lines (login page, expanded sidebar, mobile
 * footer); `compact` is a single © icon with the details in its tooltip (icon-only sidebar rail).
 */
export function AppCredits({
  variant = "full",
  className,
}: {
  variant?: "full" | "compact";
  className?: string;
}) {
  const line = `© ${copyrightYears()} ${APP_INFO.company} · Software developer ${APP_INFO.developer} · Queries: ${APP_INFO.contactEmail}`;

  if (variant === "compact") {
    return (
      <a
        href={`mailto:${APP_INFO.contactEmail}`}
        title={line}
        aria-label={line}
        className={cn(
          "flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground",
          className,
        )}
      >
        <Copyright className="size-4" aria-hidden />
      </a>
    );
  }

  return (
    <div
      className={cn(
        "space-y-0.5 text-[11px] leading-4 text-muted-foreground",
        className,
      )}
    >
      <p className="inline-flex items-center gap-1">
        <Copyright className="size-3 shrink-0" aria-hidden />
        <span>
          {copyrightYears()} {APP_INFO.company}
        </span>
      </p>
      <p>Software developer: {APP_INFO.developer}</p>
      <p className="inline-flex max-w-full items-center gap-1">
        <Mail className="size-3 shrink-0" aria-hidden />
        <span className="truncate">
          For queries:{" "}
          <a
            href={`mailto:${APP_INFO.contactEmail}`}
            className="touch-link underline-offset-2 hover:text-foreground hover:underline"
          >
            {APP_INFO.contactEmail}
          </a>
        </span>
      </p>
    </div>
  );
}
