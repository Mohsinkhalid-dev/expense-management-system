import type { LoanDto } from "@/lib/queries/loans";

/** "Sample Bank · Bike loan" or just the lender when there is no title. */
export function loanDisplayName(loan: Pick<LoanDto, "lenderName" | "title">): string {
  return loan.title ? `${loan.lenderName} · ${loan.title}` : loan.lenderName;
}

/** 1 → "1st", 2 → "2nd", 11 → "11th", 23 → "23rd". */
export function ordinalDay(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

/** Installment number padded for the "#" column: 7 → "07". */
export function installmentNo(n: number): string {
  return String(n).padStart(2, "0");
}
