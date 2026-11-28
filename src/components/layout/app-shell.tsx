import { Sidebar } from "./sidebar";
import { BottomNav } from "./bottom-nav";
import { MobileHeader } from "./mobile-header";

export function AppShell({
  name,
  email,
  reminders,
  children,
}: {
  name: string;
  email: string;
  reminders: { overdue: number; dueSoon: number };
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-background">
      <Sidebar name={name} email={email} reminders={reminders} />
      <MobileHeader name={name} email={email} reminders={reminders} />
      <main className="min-w-0 pb-[calc(72px+env(safe-area-inset-bottom))] md:pb-0 md:pl-16 lg:pl-60">
        <div className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 md:py-8 lg:px-8">{children}</div>
      </main>
      <BottomNav />
    </div>
  );
}
