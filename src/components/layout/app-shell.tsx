import { Sidebar } from "./sidebar";
import { BottomNav } from "./bottom-nav";
import { MobileHeader } from "./mobile-header";
import { AppCredits } from "./app-credits";
import { Suspense } from "react";
import { SidebarToggle } from "./sidebar-toggle";
import { NavigationProgress } from "./navigation-progress";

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
      <SidebarToggle />
      <Suspense fallback={null}>
        <NavigationProgress />
      </Suspense>
      <MobileHeader name={name} email={email} reminders={reminders} />
      <main className="min-w-0 pb-[calc(72px+env(safe-area-inset-bottom))] transition-[padding] duration-300 ease-in-out md:pb-0 md:pl-16 lg:pl-60 collapsed:lg:pl-16">
        <div className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 md:py-8 lg:px-8">
          {children}
        </div>
        <AppCredits className="mx-auto w-full max-w-7xl border-t px-4 py-4 text-center md:hidden [&>p]:justify-center" />
      </main>
      <BottomNav />
    </div>
  );
}
