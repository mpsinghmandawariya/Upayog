import { createContext } from "react";
import type { IndustryThemeDefinition, ThemeId } from "@/design-system/industryThemes";

export type ThemeMode = "light" | "dark";

export interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  industryThemeId: ThemeId;
  activeThemeDefinition: IndustryThemeDefinition;
  setBusinessThemeId: (id: ThemeId | null) => void;
  previewOverrideId: ThemeId | null;
  setPreviewOverrideId: (id: ThemeId | null) => void;
}

export const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);
