import { useCallback, useEffect, useState, type ReactNode } from "react";
import { LanguageContext, type AppLanguage } from "@/context/language-context";

const LANG_KEY = "upayog-app-language";

function getInitialLanguage(): AppLanguage {
  if (typeof window === "undefined") return "en";
  const saved = window.localStorage.getItem(LANG_KEY);
  return saved === "hi" ? "hi" : "en";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(getInitialLanguage);

  useEffect(() => {
    window.localStorage.setItem(LANG_KEY, lang);
  }, [lang]);

  const setLang = useCallback((next: AppLanguage) => setLangState(next), []);
  const toggleLang = useCallback(
    () => setLangState((prev) => (prev === "en" ? "hi" : "en")),
    []
  );
  const t = useCallback((en: string, hi: string) => (lang === "hi" ? hi : en), [lang]);

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}
