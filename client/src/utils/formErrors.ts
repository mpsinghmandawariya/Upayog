import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { extractApiError, type ApiErrorDetail } from "@/services/apiClient";

export interface FormErrorState {
  summary: string;
  details: ApiErrorDetail[];
  fieldErrors: Record<string, string>;
}

/**
 * Converts any thrown client/API error into an explicit form-friendly state object
 * preserving per-field error keys alongside an actionable human summary.
 */
export function parseFormErrorState(err: unknown): FormErrorState {
  const parsed = extractApiError(err);
  return {
    summary: parsed.message,
    details: parsed.details,
    fieldErrors: parsed.fieldErrors
  };
}

/**
 * Pushes server-side validation field details directly onto a React Hook Form
 * controller so inline errors appear underneath every invalid input, while also
 * returning a structured summary banner payload.
 */
export function applyServerErrorsToForm<TFieldValues extends FieldValues>(
  err: unknown,
  setError: UseFormSetError<TFieldValues>,
  allowedFields?: ReadonlyArray<Path<TFieldValues>>
): FormErrorState {
  const state = parseFormErrorState(err);
  for (const [field, message] of Object.entries(state.fieldErrors)) {
    if (!allowedFields || allowedFields.includes(field as Path<TFieldValues>)) {
      setError(field as Path<TFieldValues>, {
        type: "server",
        message
      });
    }
  }
  return state;
}

/**
 * Helper to look up a clear inline field error message across React Hook Form
 * errors or controlled form state error maps.
 */
export function getReadableFieldError(
  rhfMessage: string | undefined,
  serverFieldErrors: Record<string, string> | undefined,
  fieldKey: string
): string | undefined {
  return rhfMessage || serverFieldErrors?.[fieldKey];
}
