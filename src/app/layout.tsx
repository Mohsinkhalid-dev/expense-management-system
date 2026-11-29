import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";
import { cn } from "@/lib/utils";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

/**
 * Resolves the saved theme (or the OS preference, for "system") and stamps it on <html> before
 * first paint so there is no flash of the wrong theme. Mirrors the resolution logic in
 * src/components/settings/theme-toggle.tsx — keep both in sync if the storage key changes.
 */
const themeScript = `(function(){try{var m=localStorage.getItem('ems:theme-mode');var mode=(m==='light'||m==='dark')?m:'system';var resolved=mode==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):mode;var r=document.documentElement;r.setAttribute('data-theme',resolved);r.setAttribute('data-theme-mode',mode);if(localStorage.getItem('ems:sidebar')==='collapsed'){r.setAttribute('data-sidebar','collapsed');}}catch(e){}})();`;

export const metadata: Metadata = {
  title: { default: "Expense Manager", template: "%s · Expense Manager" },
  description: "Personal expense, credit card, loan, committee and savings tracker.",
  applicationName: "Expense Manager",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Expense Manager" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafa" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={cn("font-sans", inter.variable)} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh overflow-x-hidden bg-background font-sans text-foreground antialiased">
        <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
        <Toaster position="top-right" closeButton offset={{ top: "1rem", right: "1rem" }} mobileOffset={{ top: "calc(0.75rem + env(safe-area-inset-top))", right: "0.75rem", left: "0.75rem" }} />
      </body>
    </html>
  );
}
