import "server-only";

/** Resend HTTP API (free tier: 3,000 emails/month, 100/day). No SDK needed. */
export async function sendEmail(
  to: string,
  subject: string,
  html: string,
  text: string,
): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return false;
  const from =
    process.env.REMINDER_EMAIL_FROM ??
    "Expense Manager <onboarding@resend.dev>";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from, to: [to], subject, html, text }),
  });
  if (!res.ok) {
    console.error(
      "[reminders:email]",
      res.status,
      (await res.text()).slice(0, 200),
    );
    return false;
  }
  return true;
}
