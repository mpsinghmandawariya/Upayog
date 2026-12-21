import { Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/hooks/useLanguage";

export function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { lang, toggleLang } = useLanguage();

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={toggleLang}
      aria-label={lang === "en" ? "Switch to Hindi" : "Switch to English"}
      className="h-9 rounded-full px-3 text-xs font-semibold gap-1.5"
    >
      <Languages className="h-3.5 w-3.5 text-primary" />
      {compact ? (lang === "en" ? "हिं" : "EN") : lang === "en" ? "EN / हिंदी" : "हिंदी / EN"}
    </Button>
  );
}
