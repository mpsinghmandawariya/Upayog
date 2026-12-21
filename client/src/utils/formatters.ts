/**
 * Display formatting helpers. All authoritative financial calculations happen
 * on the backend in integer paise / milligrams / basis points.
 */

export function formatPaiseToInr(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(rupees);
}

export function parseRupeesToPaise(value: string | number): number {
  const cleaned = String(value).replace(/,/g, "").trim();
  if (!cleaned) {
    return 0;
  }
  const match = /^(-?\d+)(?:\.(\d{1,2}))?/.exec(cleaned);
  if (!match) {
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? Math.round(parsed * 100) : 0;
  }
  const negative = match[1]!.startsWith("-");
  const whole = Math.abs(Number(match[1]));
  const frac = Number((match[2] ?? "").padEnd(2, "0"));
  const total = whole * 100 + frac;
  return negative ? -total : total;
}

export function formatMgToGrams(milligrams: number): string {
  return `${(milligrams / 1000).toFixed(3)} g`;
}

export function formatBpsToPercent(bps: number): string {
  return `${(bps / 100).toFixed(2)}%`;
}

export function formatDate(isoOrDate: string | Date | undefined | null): string {
  if (!isoOrDate) {
    return "—";
  }
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) {
    return "—";
  }
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(d);
}

export function formatDateTime(isoOrDate: string | Date | undefined | null): string {
  if (!isoOrDate) {
    return "—";
  }
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) {
    return "—";
  }
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(d);
}
