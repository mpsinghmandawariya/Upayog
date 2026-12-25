import { NextFunction, Request, Response } from "express";
import { ErrorDetail, ValidationError } from "../utils/appError";

const PROTOTYPE_POLLUTION_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const STRUCTURED_LOOKUP_FIELDS = new Set([
  "identifier",
  "email",
  "mobile",
  "phone",
  "ownerMobile",
  "walkInCustomerMobile",
  "code",
  "roleCode",
  "sku",
  "variantSku",
  "barcode",
  "gstin",
  "pan",
  "invoiceNumber",
  "loanNumber",
  "assetCode",
  "agreementNumber",
  "supplierInvoiceNumber",
  "otp",
  "idNumber",
  "upiId",
  "sortBy",
  "sortOrder",
  "category",
  "channel"
]);

const INJECTION_SIGNATURE_PATTERNS: RegExp[] = [
  /\bUNION\s+(?:ALL\s+)?SELECT\b/i,
  /(?:^|['"`\s])(?:OR|AND)\s+(?:['"\d]+\s*=\s*['"\d]+|TRUE\b|FALSE\b)/i,
  /;\s*(?:DROP|TRUNCATE|ALTER|DELETE|INSERT|UPDATE|EXEC(?:UTE)?)\s+(?:TABLE|DATABASE|INTO|FROM|SET)\b/i,
  /(?:\b(?:WAITFOR\s+DELAY|BENCHMARK\s*\(|PG_SLEEP\s*\(|SLEEP\s*\()|(?:['"]\s*(?:--|#|;)\s*$)|\/\*[\s\S]*?\*\/)/i,
  /(?:\$where|\bthis\.[a-zA-Z_$])/i
];

function hasSqlOrOperatorSignature(value: string): boolean {
  if (value.includes("\0")) {
    return true;
  }
  return INJECTION_SIGNATURE_PATTERNS.some((pattern) => pattern.test(value));
}

function inspectPayload(
  value: unknown,
  pathPrefix: string,
  options: { checkAllStringsForSql: boolean; currentField?: string },
  issues: ErrorDetail[],
  depth = 0
): void {
  if (depth > 16 || issues.length >= 10 || value === null || value === undefined) {
    return;
  }

  if (typeof value === "string") {
    if (value.includes("\0")) {
      issues.push({
        field: pathPrefix || "input",
        message: "Invalid null-byte character sequence in input"
      });
      return;
    }

    const fieldName = options.currentField ?? "";
    const shouldInspectSql =
      options.checkAllStringsForSql || STRUCTURED_LOOKUP_FIELDS.has(fieldName);

    if (shouldInspectSql && hasSqlOrOperatorSignature(value)) {
      issues.push({
        field: pathPrefix || fieldName || "input",
        message: "Potentially unsafe query or SQL/NoSQL injection pattern rejected"
      });
    }
    return;
  }

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      inspectPayload(value[i], `${pathPrefix}[${i}]`, options, issues, depth + 1);
    }
    return;
  }

  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj);
    for (const key of keys) {
      const nextPath = pathPrefix ? `${pathPrefix}.${key}` : key;
      if (PROTOTYPE_POLLUTION_KEYS.has(key)) {
        issues.push({
          field: nextPath,
          message: `Disallowed prototype property '${key}' detected`
        });
        continue;
      }
      if (key.startsWith("$") || key.includes(".") || key.includes("\0")) {
        issues.push({
          field: nextPath,
          message: `Disallowed query operator key '${key}' detected`
        });
        continue;
      }

      inspectPayload(
        obj[key],
        nextPath,
        { checkAllStringsForSql: options.checkAllStringsForSql, currentField: key },
        issues,
        depth + 1
      );
    }
  }
}

/**
 * Blocks MongoDB operator injection (`$ne`, `$gt`, `$where`, dotted keys),
 * prototype pollution (`__proto__`, `constructor`, `prototype`), null-byte injection,
 * and SQL injection payloads across params, query strings, and request bodies.
 */
export function inputSecurityMiddleware(req: Request, _res: Response, next: NextFunction): void {
  const issues: ErrorDetail[] = [];

  if (req.params && Object.keys(req.params).length > 0) {
    inspectPayload(req.params, "", { checkAllStringsForSql: true }, issues);
  }
  if (req.query && Object.keys(req.query).length > 0) {
    inspectPayload(req.query, "", { checkAllStringsForSql: true }, issues);
  }
  if (req.body && typeof req.body === "object") {
    inspectPayload(req.body, "", { checkAllStringsForSql: false }, issues);
  }

  if (issues.length > 0) {
    next(
      new ValidationError(
        "Security validation failed: disallowed query operator or injection pattern detected",
        issues
      )
    );
    return;
  }

  next();
}
