import type { ZodError } from "zod";
import { recordActivity } from "@/lib/activity-log";

/** Every Server Action returns this shape; never throw to the client. */
export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function fail<T = never>(
  error: string,
  fieldErrors?: Record<string, string[]>,
): ActionResult<T> {
  return { ok: false, error, fieldErrors };
}

export function fromZodError<T = never>(err: ZodError): ActionResult<T> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of err.issues) {
    const key = issue.path.length ? issue.path.map(String).join(".") : "_root";
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return fail("Please correct the highlighted fields.", fieldErrors);
}

export const UNAUTHENTICATED =
  "Your session has expired. Please sign in again.";
export const NOT_FOUND = "That record could not be found.";

/**
 * Rejections are logged by operation + message + field names only (never submitted values), and
 * every outcome lands in the user's activity log (src/lib/activity-log.ts).
 */
async function logRejection<T>(operation: string, result: ActionResult<T>) {
  if (!result.ok) {
    console.warn(
      `[action:${operation}] rejected: ${result.error}`,
      result.fieldErrors ? Object.keys(result.fieldErrors) : "",
    );
  }
  await recordActivity(operation, result);
  return result;
}

/** Wraps unexpected failures so the user sees a sane message and the server logs the cause. */
export async function guard<T>(
  operation: string,
  fn: () => Promise<ActionResult<T>>,
) {
  try {
    return logRejection(operation, await fn());
  } catch (error) {
    console.error(
      `[action:${operation}]`,
      error instanceof Error ? error.message : error,
    );
    return fail<T>("Something went wrong. Please try again.");
  }
}

/**
 * Throw inside `db.transaction` to abort it with a user-facing message.
 * (Returning `{ ok: false }` from inside a transaction would still COMMIT.)
 */
export class ActionError extends Error {
  constructor(
    message: string,
    public readonly fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ActionError";
  }
}

/** Like `guard`, but maps ActionError to a clean failure instead of the generic message. */
export async function run<T>(
  operation: string,
  fn: () => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  try {
    return logRejection(operation, await fn());
  } catch (error) {
    if (error instanceof ActionError)
      return logRejection(operation, fail<T>(error.message, error.fieldErrors));
    console.error(
      `[action:${operation}]`,
      error instanceof Error ? error.message : error,
    );
    return fail<T>("Something went wrong. Please try again.");
  }
}
