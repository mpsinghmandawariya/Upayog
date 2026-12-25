/**
 * Escapes all PCRE/ECMA regex metacharacters so user-supplied search text
 * can never trigger ReDoS or malformed regular expression errors in MongoDB.
 */
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Builds a bounded, case-insensitive RegExp safely from raw query text.
 * Uses a native RegExp instance so Mongoose `sanitizeFilter` never misinterprets `$regex`.
 */
export function buildSafeSearchRegex(value: string, maxLength = 120): RegExp {
  const normalized = value.trim().slice(0, maxLength);
  return new RegExp(escapeRegex(normalized), "i");
}
