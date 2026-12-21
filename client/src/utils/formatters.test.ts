import { describe, expect, it } from "vitest";
import {
  formatBpsToPercent,
  formatMgToGrams,
  formatPaiseToInr,
  parseRupeesToPaise
} from "@/utils/formatters";

describe("Financial & Measurement Formatters", () => {
  it("formats integer paise to INR currency string accurately", () => {
    expect(formatPaiseToInr(125050)).toContain("1,250.50");
    expect(formatPaiseToInr(0)).toContain("0.00");
  });

  it("parses rupee strings to exact integer paise without floating-point drift", () => {
    expect(parseRupeesToPaise("19.99")).toBe(1999);
    expect(parseRupeesToPaise("1,000.5")).toBe(100050);
    expect(parseRupeesToPaise("250")).toBe(25000);
  });

  it("formats milligrams to grams and basis points to percentages", () => {
    expect(formatMgToGrams(12540)).toBe("12.540 g");
    expect(formatBpsToPercent(1800)).toBe("18.00%");
  });
});
