/**
 * Integer financial arithmetic utilities.
 * All currency amounts are represented as integer paise (1 INR = 100 paise).
 * All tax/interest/wastage rates are represented in basis points (1% = 100 bps).
 * All jewellery weights are represented in milligrams (1 gram = 1000 mg).
 */

export function assertSafeInteger(value: number, label: string): number {
  if (!Number.isSafeInteger(value)) {
    throw new Error(`${label} must be a safe integer (received ${String(value)})`);
  }
  return value;
}

/**
 * Parses a decimal string or number (up to 3 decimals) into integer milli-units
 * (e.g. 1.25 kg -> 1250 milli-units) without floating-point drift.
 */
export function parseDecimalToMilli(value: string | number): number {
  const cleaned = String(value).replace(/,/g, "").trim();
  if (!cleaned) {
    return 0;
  }
  const match = /^(-?\d+)(?:\.(\d{1,3}))?$/.exec(cleaned);
  if (match) {
    const negative = match[1]!.startsWith("-");
    const whole = Math.abs(Number(match[1]));
    const frac = Number((match[2] ?? "").padEnd(3, "0"));
    const total = whole * 1000 + frac;
    return negative ? -total : total;
  }
  const numeric = Number(cleaned);
  if (!Number.isFinite(numeric)) {
    throw new Error(`Invalid decimal quantity: ${cleaned}`);
  }
  return Math.round(numeric * 1000);
}

export function multiplyRoundHalfUp(amount: number, numerator: number, denominator: number): number {
  if (denominator <= 0) {
    throw new Error("Denominator must be positive");
  }
  const product = BigInt(Math.round(amount)) * BigInt(Math.round(numerator));
  const denom = BigInt(Math.round(denominator));
  const half = denom / 2n;
  const result =
    product >= 0n ? (product + half) / denom : -((-product + half) / denom);
  return Number(result);
}

/**
 * Computes percentage in basis points (1% = 100 bps, 18% = 1800 bps) over integer paise.
 */
export function computeBpsAmount(basePaise: number, bps: number): number {
  assertSafeInteger(basePaise, "basePaise");
  assertSafeInteger(bps, "bps");
  return multiplyRoundHalfUp(basePaise, bps, 10000);
}

/**
 * Computes line total for quantity (stored with milli-precision, e.g., qty * 1000 = 1000 for 1 unit)
 * or direct scalar quantity. Using milli-units (1 unit = 1000 milli-units) supports fractional
 * textile meters / grocery kg / jewellery grams without floating-point math.
 */
export function computeMilliQtyTotal(unitPricePaise: number, milliQty: number): number {
  assertSafeInteger(unitPricePaise, "unitPricePaise");
  assertSafeInteger(milliQty, "milliQty");
  return multiplyRoundHalfUp(unitPricePaise, milliQty, 1000);
}

export interface GstSplitResult {
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  grandTotalPaise: number;
}

export function computeGstSplit(
  taxablePaise: number,
  gstRateBps: number,
  isInterState: boolean
): GstSplitResult {
  const totalTaxPaise = computeBpsAmount(taxablePaise, gstRateBps);
  if (isInterState) {
    return {
      taxablePaise,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: totalTaxPaise,
      totalTaxPaise,
      grandTotalPaise: taxablePaise + totalTaxPaise
    };
  }
  const cgstPaise = Math.floor(totalTaxPaise / 2);
  const sgstPaise = totalTaxPaise - cgstPaise;
  return {
    taxablePaise,
    cgstPaise,
    sgstPaise,
    igstPaise: 0,
    totalTaxPaise,
    grandTotalPaise: taxablePaise + totalTaxPaise
  };
}
