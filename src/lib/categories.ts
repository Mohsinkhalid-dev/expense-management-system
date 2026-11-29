import type { TransactionType } from "./db/schema";

export type SeedCategory = {
  slug: string;
  name: string;
  kind: TransactionType;
  icon: string;
  color: string;
  children?: { slug: string; name: string; icon?: string }[];
};

/**
 * System categories created for every user on first sign-in.
 * Slugs are stable identifiers used by the modules (bills, cards, loans, ...).
 */
export const SYSTEM_CATEGORIES: SeedCategory[] = [
  {
    slug: "rent",
    name: "Rent",
    kind: "expense",
    icon: "home",
    color: "var(--chart-2)",
    children: [
      { slug: "hostel-rent", name: "Hostel Rent" },
      { slug: "house-rent", name: "House Rent" },
    ],
  },
  {
    slug: "travel",
    name: "Travel",
    kind: "expense",
    icon: "bus",
    color: "var(--chart-3)",
    children: [
      { slug: "bus-tickets", name: "Bus Tickets" },
      { slug: "indrive", name: "InDrive" },
      { slug: "local-transport", name: "Local Transportation" },
    ],
  },
  {
    slug: "fuel",
    name: "Fuel",
    kind: "expense",
    icon: "fuel",
    color: "var(--chart-4)",
    children: [
      { slug: "bike-fuel", name: "Bike Fuel" },
      { slug: "car-fuel", name: "Car Fuel" },
    ],
  },
  {
    slug: "food",
    name: "Food",
    kind: "expense",
    icon: "utensils",
    color: "var(--chart-1)",
    children: [
      { slug: "breakfast", name: "Breakfast" },
      { slug: "lunch", name: "Lunch" },
      { slug: "dinner", name: "Dinner" },
      { slug: "snacks", name: "Snacks" },
      { slug: "dry-fruits", name: "Dry Fruits" },
    ],
  },
  {
    slug: "utilities",
    name: "Internet & Mobile",
    kind: "expense",
    icon: "wifi",
    color: "var(--chart-2)",
    children: [
      { slug: "home-internet", name: "Home Internet Bill" },
      { slug: "mobile-package", name: "Mobile Package" },
    ],
  },
  {
    slug: "credit-card",
    name: "Credit Card",
    kind: "expense",
    icon: "credit-card",
    color: "var(--chart-8)",
    children: [{ slug: "credit-card-payment", name: "Credit Card Payment" }],
  },
  {
    slug: "loan",
    name: "Loan",
    kind: "expense",
    icon: "landmark",
    color: "var(--chart-7)",
    children: [{ slug: "loan-installment", name: "Loan Installment" }],
  },
  {
    slug: "committee",
    name: "Committee",
    kind: "expense",
    icon: "users",
    color: "var(--chart-5)",
    children: [{ slug: "committee-contribution", name: "Committee Contribution" }],
  },
  {
    slug: "savings",
    name: "Savings",
    kind: "expense",
    icon: "piggy-bank",
    color: "var(--chart-6)",
    children: [{ slug: "savings-transfer", name: "Savings Transfer" }],
  },
  {
    slug: "other",
    name: "Other",
    kind: "expense",
    icon: "circle-ellipsis",
    color: "var(--chart-other)",
    children: [{ slug: "other-expense", name: "Other Expense" }],
  },
  { slug: "salary", name: "Salary", kind: "income", icon: "briefcase", color: "var(--chart-6)" },
  { slug: "other-income", name: "Other Income", kind: "income", icon: "coins", color: "var(--chart-3)" },
];

/** Slugs whose colour should render with a 45° hatch in charts (shares Rent's hue). */
export const HATCHED_CATEGORY_SLUGS = ["utilities"] as const;

/** Parent slugs shown as tabs on the Expenses page (bills/cards/loans have their own pages). */
export const EXPENSE_TAB_SLUGS = ["food", "travel", "fuel", "other"] as const;

/** Child slugs that the Bills page manages. */
export const BILL_CATEGORY_SLUGS = ["hostel-rent", "house-rent", "home-internet", "mobile-package"] as const;
