"use client";

/**
 * Per-device "clear notifications" state for the reminders bell. Dismissing never touches the
 * underlying bill/card/loan/committee record — it only hides that item from the reminders
 * popover for the rest of today. It resets automatically on a new day (Asia/Karachi), so an
 * item still unpaid tomorrow shows up again.
 */

const STORAGE_KEY = "ems:reminders:dismissed";

type Stored = { date: string; ids: string[] };

function readRaw(): Stored | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Stored>;
    if (typeof parsed.date !== "string" || !Array.isArray(parsed.ids))
      return null;
    return {
      date: parsed.date,
      ids: parsed.ids.filter((id): id is string => typeof id === "string"),
    };
  } catch {
    return null;
  }
}

/** Dismissed reminder keys ("<kind>-<id>") for `today`; empty on a new day or if storage is unavailable. */
export function loadDismissedToday(today: string): Set<string> {
  const stored = readRaw();
  if (!stored || stored.date !== today) return new Set();
  return new Set(stored.ids);
}

export function saveDismissed(today: string, ids: Set<string>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ date: today, ids: [...ids] } satisfies Stored),
    );
  } catch {
    // Storage full or blocked (e.g. private browsing) — dismissals just won't survive a reload.
  }
}
