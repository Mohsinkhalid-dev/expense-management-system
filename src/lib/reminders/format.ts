import type { PayableItem } from "@/lib/queries/dashboard";
import { dueLabel, formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";

export type Digest = { overdue: PayableItem[]; dueSoon: PayableItem[] };

export function digestIsEmpty(d: Digest) {
  return d.overdue.length === 0 && d.dueSoon.length === 0;
}

function line(item: PayableItem, today: string) {
  return `${item.title} — ${formatMoney(item.amount)} — due ${formatDate(item.dueDate)} (${dueLabel(item.dueDate, today)})`;
}

export function digestSubject(d: Digest) {
  const parts: string[] = [];
  if (d.overdue.length) parts.push(`${d.overdue.length} overdue`);
  if (d.dueSoon.length) parts.push(`${d.dueSoon.length} due soon`);
  return `Expense Manager: ${parts.join(", ")}`;
}

export function digestText(d: Digest, today: string, appUrl: string) {
  const out: string[] = [];
  if (d.overdue.length) {
    out.push("OVERDUE");
    d.overdue.forEach((i) => out.push(`• ${line(i, today)}`));
    out.push("");
  }
  if (d.dueSoon.length) {
    out.push("DUE SOON");
    d.dueSoon.forEach((i) => out.push(`• ${line(i, today)}`));
    out.push("");
  }
  out.push(`Open the app: ${appUrl}/dashboard`);
  return out.join("\n");
}

/* ---- Per-payment alert emails (src/lib/reminders/alerts.ts) ---- */

type AlertStage = "upcoming" | "due" | "overdue";

function stageHeadline(item: PayableItem, stage: AlertStage, today: string) {
  if (stage === "overdue")
    return `${item.title} is overdue (${dueLabel(item.dueDate, today)})`;
  if (stage === "due") return `${item.title} is due today`;
  return `${item.title} is due ${dueLabel(item.dueDate, today)}`;
}

export function alertSubject(
  item: PayableItem,
  stage: AlertStage,
  today: string,
) {
  const prefix = stage === "overdue" ? "Overdue" : "Reminder";
  return `${prefix}: ${stageHeadline(item, stage, today)} — ${formatMoney(item.amount)}`;
}

export function alertText(
  item: PayableItem,
  stage: AlertStage,
  today: string,
  appUrl: string,
) {
  return [
    stageHeadline(item, stage, today),
    "",
    line(item, today),
    item.subtitle,
    "",
    `Open it: ${appUrl}${item.href}`,
  ].join("\n");
}

export function alertHtml(
  item: PayableItem,
  stage: AlertStage,
  today: string,
  appUrl: string,
) {
  const color =
    stage === "overdue" ? "#991b1b" : stage === "due" ? "#92400e" : "#1c5cab";
  return `<div style="font-family:ui-sans-serif,system-ui,sans-serif;color:#09090b;max-width:560px">
<h2 style="font-size:18px;margin:0 0 4px;color:${color}">${esc(stageHeadline(item, stage, today))}</h2>
<p style="margin:0;color:#52525b;font-size:13px">${formatDate(today, "EEEE, d MMMM yyyy")}</p>
<p style="margin:16px 0 4px;font-size:15px"><strong>${esc(formatMoney(item.amount))}</strong> — due ${formatDate(item.dueDate)}</p>
<p style="margin:0;color:#52525b;font-size:13px">${esc(item.subtitle)}</p>
<p style="margin-top:20px;font-size:13px"><a href="${appUrl}${item.href}" style="color:#1c5cab">Open ${esc(item.title)} in Expense Manager</a></p>
<p style="margin-top:16px;color:#71717a;font-size:12px">You asked for an email alert on this payment. Turn it off under Settings → Upcoming payments &amp; alerts.</p>
</div>`;
}

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function digestHtml(d: Digest, today: string, appUrl: string) {
  const section = (title: string, items: PayableItem[], color: string) =>
    items.length
      ? `<h3 style="margin:16px 0 8px;font-size:14px;color:${color}">${title}</h3><ul style="padding-left:18px;margin:0">${items
          .map(
            (i) =>
              `<li style="margin:4px 0;font-size:14px"><a href="${appUrl}${i.href}" style="color:#1c5cab">${esc(i.title)}</a> — <strong>${esc(formatMoney(i.amount))}</strong> — due ${formatDate(i.dueDate)} (${dueLabel(i.dueDate, today)})</li>`,
          )
          .join("")}</ul>`
      : "";
  return `<div style="font-family:ui-sans-serif,system-ui,sans-serif;color:#09090b;max-width:560px">
<h2 style="font-size:18px;margin:0 0 4px">Payment reminders</h2>
<p style="margin:0;color:#52525b;font-size:13px">${formatDate(today, "EEEE, d MMMM yyyy")}</p>
${section("Overdue", d.overdue, "#991b1b")}
${section("Due soon", d.dueSoon, "#92400e")}
<p style="margin-top:20px;font-size:13px"><a href="${appUrl}/dashboard" style="color:#1c5cab">Open Expense Manager</a></p>
</div>`;
}
