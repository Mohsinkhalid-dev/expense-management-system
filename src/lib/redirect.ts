/** Only same-origin absolute paths are allowed as post-login destinations (no `//host`, no scheme). */
export function safeRedirectPath(value: string | null | undefined, fallback = "/dashboard"): string {
  if (!value) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (/[\r\n]/.test(value) || value.includes(":")) return fallback;
  return value;
}
