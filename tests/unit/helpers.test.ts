import { describe, expect, it } from "vitest";
import {
  addDaysISO,
  addMonthsClamped,
  dateForDay,
  dayOfMonthOrEnd,
  daysUntil,
  dueLabel,
  monthRange,
  nextDayAfter,
  parsePeriod,
  shiftPeriod,
} from "@/lib/dates";
import { formatMoney, parseMoney, percentOf, round2 } from "@/lib/money";
import { deriveStatus } from "@/lib/status";
import {
  bankLogoSources,
  bankMonogram,
  findLenderByName,
  getBank,
} from "@/lib/banks";

describe("dates", () => {
  it("clamps day-of-month arithmetic", () => {
    expect(addMonthsClamped("2026-01-31", 1, 31)).toBe("2026-02-28");
    expect(addMonthsClamped("2028-01-31", 1, 31)).toBe("2028-02-29");
    expect(addMonthsClamped("2026-01-15", 2, 30)).toBe("2026-03-30");
    expect(dateForDay({ month: 2, year: 2026 }, 31)).toBe("2026-02-28");
    expect(dateForDay({ month: 11, year: 2026 }, 5)).toBe("2026-11-05");
    expect(dayOfMonthOrEnd("2026-11-30")).toBe(31);
    expect(dayOfMonthOrEnd("2026-11-29")).toBe(29);
    expect(dayOfMonthOrEnd("2026-02-28")).toBe(31);
  });
  it("computes month ranges and shifts periods", () => {
    expect(monthRange({ month: 2, year: 2026 })).toEqual({
      start: "2026-02-01",
      end: "2026-02-28",
    });
    expect(shiftPeriod({ month: 12, year: 2026 }, 1)).toEqual({
      month: 1,
      year: 2027,
    });
    expect(shiftPeriod({ month: 1, year: 2026 }, -1)).toEqual({
      month: 12,
      year: 2025,
    });
  });
  it("parses period params with safe fallbacks", () => {
    const p = parsePeriod("13", "abc");
    expect(p.month).toBeGreaterThanOrEqual(1);
    expect(p.month).toBeLessThanOrEqual(12);
    expect(parsePeriod("3", "2025")).toEqual({ month: 3, year: 2025 });
  });
  it("labels due dates relative to a given today", () => {
    expect(daysUntil("2026-11-30", "2026-11-28")).toBe(2);
    expect(dueLabel("2026-11-28", "2026-11-28")).toBe("Due today");
    expect(dueLabel("2026-11-29", "2026-11-28")).toBe("Due tomorrow");
    expect(dueLabel("2026-11-25", "2026-11-28")).toBe("3 days overdue");
    expect(addDaysISO("2026-11-28", 3)).toBe("2026-12-01");
  });
});

describe("statement cycle", () => {
  it("hangs the due day off the statement date, not the calendar month", () => {
    // Statement on the 18th, payment due on the 6th: the 6th of that month is already gone,
    // so the due date is the 6th of the month after the statement.
    expect(nextDayAfter("2026-12-18", 6)).toBe("2027-01-06");
    // A due day later in the month than the statement day stays in the statement's own month.
    expect(nextDayAfter("2026-12-04", 24)).toBe("2026-12-24");
    // The statement day itself never counts as its own due date.
    expect(nextDayAfter("2026-12-06", 6)).toBe("2027-01-06");
    // Short months clamp rather than spilling into the next one.
    expect(nextDayAfter("2027-01-31", 31)).toBe("2027-02-28");
  });
});

describe("status", () => {
  it("derives overdue only when unpaid and due before today", () => {
    expect(deriveStatus("paid", "2020-01-01", "2026-11-28")).toBe("paid");
    expect(deriveStatus("unpaid", "2026-11-28", "2026-11-28")).toBe("unpaid");
    expect(deriveStatus("unpaid", "2026-11-27", "2026-11-28")).toBe("overdue");
  });
});

describe("money", () => {
  it("formats PKR amounts", () => {
    expect(formatMoney(1250000)).toBe("Rs 1,250,000");
    expect(formatMoney(-12500)).toBe("-Rs 12,500");
    expect(formatMoney(0)).toBe("Rs 0");
    expect(formatMoney(1250.5)).toBe("Rs 1,250.50");
    expect(formatMoney(2500000, { compact: true })).toBe("Rs 2.5M");
    expect(formatMoney(250000, { compact: true })).toBe("Rs 250K");
    expect(formatMoney(500, { signed: true })).toBe("+Rs 500");
  });
  it("rounds and computes fees", () => {
    expect(round2(1.005)).toBe(1.01);
    expect(percentOf(50000, 2.5)).toBe(1250);
    expect(percentOf(12345, 3)).toBe(370.35);
    expect(parseMoney("Rs 1,25,000")).toBe(125000);
    expect(Number.isNaN(parseMoney(""))).toBe(true);
  });
});

describe("banks", () => {
  it("falls back to 'other' and builds a logo chain", () => {
    expect(getBank("nope").code).toBe("other");
    expect(bankLogoSources(getBank("other"))).toEqual([]);
    process.env.NEXT_PUBLIC_LOCAL_BANK_LOGOS = "hbl";
    const hbl = bankLogoSources(getBank("hbl"));
    expect(hbl[0]).toBe("/banks/hbl.png");
    delete process.env.NEXT_PUBLIC_LOCAL_BANK_LOGOS;
    expect(bankLogoSources(getBank("hbl"))[0]).toContain(
      "google.com/s2/favicons",
    );
    expect(hbl.some((s) => s.includes("google.com/s2/favicons"))).toBe(true);
    // Bundled logos are tried first without any env configuration.
    expect(bankLogoSources(getBank("alfalah"))[0]).toBe("/banks/alfalah.png");
    expect(bankLogoSources(getBank("ubl"))[0]).toBe("/banks/ubl.png");
    for (const code of [
      "afzal-electronics",
      "naeem-electronics",
      "qistbazaar",
      "kistpay",
    ]) {
      expect(bankLogoSources(getBank(code))[0]).toBe(`/banks/${code}.png`);
    }
    expect(findLenderByName(" afzal electronics ")?.code).toBe(
      "afzal-electronics",
    );
    expect(findLenderByName("UBL")?.code).toBe("ubl");
    expect(findLenderByName("Some Shop")).toBeUndefined();
    expect(getBank("samba").code).toBe("other");
    expect(bankMonogram(getBank("hbl"))).toBe("HBL");
    expect(bankMonogram(getBank("alfalah"))).toBe("ALF");
  });
});

describe("card network", () => {
  it("detects the network, validates the checksum and keeps only the last four", async () => {
    const {
      detectCardNetwork,
      isValidCardNumber,
      lastFourOf,
      formatCardNumber,
    } = await import("@/lib/card-network");
    expect(detectCardNetwork("4111 1111 1111 1111")).toBe("visa");
    expect(detectCardNetwork("5555555555554444")).toBe("mastercard");
    expect(detectCardNetwork("2221000000000009")).toBe("mastercard");
    expect(detectCardNetwork("3566002020360505")).toBe("other");
    expect(detectCardNetwork("")).toBeNull();
    expect(isValidCardNumber("4111111111111111")).toBe(true);
    expect(isValidCardNumber("4111111111111112")).toBe(false);
    expect(isValidCardNumber("4111")).toBe(false);
    expect(lastFourOf("4111 1111 1111 1111")).toBe("1111");
    expect(formatCardNumber("5555555555554444")).toBe("5555 5555 5555 4444");
  });

  it("accepts four digits on their own, or a whole valid number", async () => {
    const { isValidCardEntry, lastFourOf } = await import("@/lib/card-network");
    // Only the last four are stored, so four digits are a complete answer.
    expect(isValidCardEntry("1736")).toBe(true);
    expect(isValidCardEntry("0000")).toBe(true);
    expect(lastFourOf("1736")).toBe("1736");
    // A full number still has to pass Luhn.
    expect(isValidCardEntry("4111 1111 1111 1111")).toBe(true);
    expect(isValidCardEntry("4111111111111112")).toBe(false);
    // Neither one nor the other.
    expect(isValidCardEntry("173")).toBe(false);
    expect(isValidCardEntry("17365")).toBe(false);
    expect(isValidCardEntry("411111111111")).toBe(false);
    expect(isValidCardEntry("")).toBe(false);
  });
});
