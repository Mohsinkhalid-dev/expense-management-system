import { ensureProfile, requireUser } from "@/lib/auth";
import { getShellData } from "@/lib/queries/profile";
import { AppShell } from "@/components/layout/app-shell";

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  let shell = await getShellData(user.id);
  if (!shell) {
    // First visit only: seed the profile + system categories, then read the row back.
    await ensureProfile(user);
    shell = await getShellData(user.id);
  }
  const name =
    shell?.profile.displayName || (user.user_metadata?.display_name as string | undefined) || user.email?.split("@")[0] || "You";
  return (
    <AppShell name={name} email={user.email ?? ""} reminders={shell?.reminders ?? { overdue: 0, dueSoon: 0 }}>
      {children}
    </AppShell>
  );
}
