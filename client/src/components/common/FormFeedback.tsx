import { AlertCircle } from "lucide-react";
import { useLanguage } from "@/hooks/useLanguage";
import type { FormErrorState } from "@/utils/formErrors";

interface FormErrorBannerProps {
  error: FormErrorState | null;
  titleEn?: string;
  titleHi?: string;
  className?: string;
}

export function FormErrorBanner({
  error,
  titleEn = "Please fix the highlighted issues",
  titleHi = "कृपया नीचे दी गई जानकारी सुधारें",
  className = ""
}: FormErrorBannerProps) {
  const { t } = useLanguage();
  if (!error) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={`rounded-2xl border border-destructive/40 bg-destructive/10 p-3.5 text-sm text-destructive ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="min-w-0 space-y-1">
          <p className="font-semibold leading-snug">{t(titleEn, titleHi)}</p>
          <p className="text-xs leading-relaxed text-destructive/90">{error.summary}</p>
          {error.details.length > 0 ? (
            <ul className="list-disc space-y-0.5 pl-4 text-xs">
              {error.details.map((item, idx) => (
                <li key={`${item.field ?? "detail"}-${idx}`}>
                  {item.field ? (
                    <span className="font-semibold capitalize">{item.field.replace(/^(body|query|params)\./, "")}: </span>
                  ) : null}
                  <span>{item.message}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </div>
  );
}

interface FieldErrorProps {
  message?: string;
  id?: string;
}

export function FieldError({ message, id }: FieldErrorProps) {
  if (!message) return null;
  return (
    <p
      id={id}
      role="alert"
      className="mt-1 flex items-center gap-1.5 text-xs font-medium text-destructive"
    >
      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}
