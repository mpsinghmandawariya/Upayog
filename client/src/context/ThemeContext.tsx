import { useEffect, useState, type ReactNode } from "react";
import { ThemeContext, type ThemeMode } from "@/context/theme-context";
import {
  applyThemeTokensToElement,
  resolveIndustryTheme,
  type ThemeId
} from "@/design-system/industryThemes";

const STORAGE_KEY = "ubp-theme-mode";
const PREVIEW_KEY = "upayog-preview-industry-theme";

function getInitialTheme(): ThemeMode {
  if (typeof window === "undefined") {
    return "light";
  }
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (saved === "dark" || saved === "light") {
    return saved;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function getInitialPreviewTheme(): ThemeId | null {
  if (typeof window === "undefined") {
    return null;
  }
  const saved = window.localStorage.getItem(PREVIEW_KEY);
  return saved ? (saved as ThemeId) : null;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(getInitialTheme);
  const [businessThemeId, setBusinessThemeId] = useState<ThemeId | null>(null);
  const [previewOverrideId, setPreviewOverrideState] = useState<ThemeId | null>(
    getInitialPreviewTheme
  );

  const effectiveThemeId: ThemeId = previewOverrideId ?? businessThemeId ?? "UPAYOG";
  const activeThemeDefinition = resolveIndustryTheme(effectiveThemeId);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(theme);
    window.localStorage.setItem(STORAGE_KEY, theme);
    applyThemeTokensToElement(root, activeThemeDefinition, theme);
  }, [theme, activeThemeDefinition]);

  const setTheme = (mode: ThemeMode) => setThemeState(mode);
  const toggleTheme = () => setThemeState((prev) => (prev === "light" ? "dark" : "light"));

  const setPreviewOverrideId = (id: ThemeId | null) => {
    setPreviewOverrideState(id);
    if (id) {
      window.localStorage.setItem(PREVIEW_KEY, id);
    } else {
      window.localStorage.removeItem(PREVIEW_KEY);
    }
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        industryThemeId: effectiveThemeId,
        activeThemeDefinition,
        setBusinessThemeId,
        previewOverrideId,
        setPreviewOverrideId
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
