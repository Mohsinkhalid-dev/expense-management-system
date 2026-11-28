import {
  CreditCard,
  FileText,
  Landmark,
  LayoutDashboard,
  PiggyBank,
  Receipt,
  Settings,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; shortLabel?: string; icon: LucideIcon };

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/expenses", label: "Expenses", icon: Receipt },
  { href: "/income", label: "Income", icon: Wallet },
  { href: "/bills", label: "Bills", icon: FileText },
  { href: "/credit-cards", label: "Credit Cards", shortLabel: "Cards", icon: CreditCard },
  { href: "/loans", label: "Loans & EMI", shortLabel: "Loans", icon: Landmark },
  { href: "/committees", label: "Committee", icon: Users },
  { href: "/savings", label: "Savings", icon: PiggyBank },
  { href: "/settings", label: "Settings", icon: Settings },
];

/** The four items pinned to the mobile bottom bar; the rest live under "More". */
export const BOTTOM_NAV_HREFS = ["/dashboard", "/expenses", "/bills", "/credit-cards"];

export function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
