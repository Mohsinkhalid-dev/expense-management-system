/** Who built the app and how to reach them; shown in the login page footer and the sidebar. */
export const APP_INFO = {
  company: "MK Technologies",
  developer: "Mohsin Khalid",
  contactEmail: "mk.techdevelopers@gmail.com",
  /** First release year; the footer shows "2026" or "2026–<current year>". */
  since: 2026,
} as const;

export function copyrightYears(now: Date = new Date()): string {
  const year = now.getFullYear();
  return year > APP_INFO.since
    ? `${APP_INFO.since}–${year}`
    : String(APP_INFO.since);
}
