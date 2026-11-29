import {
  BadgePercent,
  Banknote,
  CalendarCheck,
  Coins,
  CreditCard,
  Landmark,
  PiggyBank,
  Receipt,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from "lucide-react";

type Floating = {
  icon: LucideIcon;
  /** Position as percentages of the viewport. */
  top: string;
  left: string;
  size: number;
  /** Seconds per float cycle and a start offset so the icons never move in sync. */
  duration: number;
  delay: number;
  rotate: number;
};

const ITEMS: Floating[] = [
  {
    icon: Wallet,
    top: "12%",
    left: "8%",
    size: 44,
    duration: 11,
    delay: 0,
    rotate: -8,
  },
  {
    icon: CreditCard,
    top: "22%",
    left: "84%",
    size: 40,
    duration: 13,
    delay: 1.5,
    rotate: 10,
  },
  {
    icon: Coins,
    top: "68%",
    left: "6%",
    size: 36,
    duration: 9,
    delay: 0.8,
    rotate: 6,
  },
  {
    icon: PiggyBank,
    top: "78%",
    left: "88%",
    size: 42,
    duration: 12,
    delay: 2.2,
    rotate: -6,
  },
  {
    icon: Receipt,
    top: "40%",
    left: "4%",
    size: 30,
    duration: 10,
    delay: 3,
    rotate: 12,
  },
  {
    icon: TrendingUp,
    top: "8%",
    left: "62%",
    size: 34,
    duration: 14,
    delay: 0.4,
    rotate: -4,
  },
  {
    icon: Landmark,
    top: "58%",
    left: "92%",
    size: 32,
    duration: 10.5,
    delay: 1.1,
    rotate: 5,
  },
  {
    icon: Banknote,
    top: "88%",
    left: "30%",
    size: 38,
    duration: 12.5,
    delay: 2.8,
    rotate: -10,
  },
  {
    icon: BadgePercent,
    top: "86%",
    left: "66%",
    size: 30,
    duration: 9.5,
    delay: 1.9,
    rotate: 8,
  },
  {
    icon: CalendarCheck,
    top: "30%",
    left: "28%",
    size: 26,
    duration: 11.5,
    delay: 3.4,
    rotate: -12,
  },
];

/**
 * Decorative finance icons drifting slowly behind the login card. Purely visual: hidden from
 * assistive tech, never intercepts clicks, and the global reduced-motion rule freezes it.
 */
export function LoginBackdrop() {
  return (
    <div
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      aria-hidden
    >
      {ITEMS.map(
        ({ icon: Icon, top, left, size, duration, delay, rotate }, i) => (
          <span
            key={i}
            className="animate-float absolute text-brand/25 dark:text-brand/20"
            style={
              {
                top,
                left,
                "--float-duration": `${duration}s`,
                "--float-delay": `${delay}s`,
                "--float-rotate": `${rotate}deg`,
              } as React.CSSProperties
            }
          >
            <Icon style={{ width: size, height: size }} strokeWidth={1.5} />
          </span>
        ),
      )}
    </div>
  );
}
