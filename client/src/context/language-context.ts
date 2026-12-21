import { createContext } from "react";

export type AppLanguage = "en" | "hi";

export interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  toggleLang: () => void;
  t: (en: string, hi: string) => string;
}

export const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);
