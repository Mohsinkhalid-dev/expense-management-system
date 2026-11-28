/** Push server-side field errors (ActionResult.fieldErrors) into react-hook-form so they show inline. */
export function applyFieldErrors(
  form: { setError: (name: never, error: { type: string; message: string }) => void },
  fieldErrors?: Record<string, string[]>,
) {
  if (!fieldErrors) return;
  for (const [name, messages] of Object.entries(fieldErrors)) {
    if (name === "_root") continue;
    form.setError(name as never, { type: "server", message: messages[0] });
  }
}
