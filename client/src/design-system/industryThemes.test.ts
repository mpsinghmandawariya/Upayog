import { describe, expect, it } from "vitest";
import {
  computeWcagContrastRatio,
  INDUSTRY_THEMES,
  type ThemeTokenPalette
} from "@/design-system/industryThemes";

const REQUIRED_AA_NORMAL_TEXT = 4.5;

function verifyPaletteContrast(name: string, mode: "light" | "dark", p: ThemeTokenPalette) {
  const pairs: Array<[string, string, string]> = [
    ["text on background", p.text, p.background],
    ["text on surface", p.text, p.surface],
    ["textMuted on background", p.textMuted, p.background],
    ["textMuted on surface", p.textMuted, p.surface],
    ["primaryForeground on primary", p.primaryForeground, p.primary],
    ["secondaryForeground on secondary", p.secondaryForeground, p.secondary],
    ["accentForeground on accent", p.accentForeground, p.accent],
    ["sidebarText on sidebarBg", p.sidebarText, p.sidebarBg],
    ["sidebarMuted on sidebarBg", p.sidebarMuted, p.sidebarBg],
    ["successForeground on success", p.successForeground, p.success],
    ["warningForeground on warning", p.warningForeground, p.warning],
    ["errorForeground on error", p.errorForeground, p.error]
  ];

  for (const [label, fg, bg] of pairs) {
    const ratio = computeWcagContrastRatio(fg, bg);
    expect(
      ratio,
      `${name} (${mode}) failed WCAG AA contrast for ${label} (${fg} on ${bg}): ${ratio}`
    ).toBeGreaterThanOrEqual(REQUIRED_AA_NORMAL_TEXT);
  }
}

describe("Upayog Industry Colour Systems — WCAG AA Contrast Verification", () => {
  it("defines distinct palettes for all 11 business verticals plus Upayog core", () => {
    expect(Object.keys(INDUSTRY_THEMES)).toHaveLength(12);
  });

  for (const themeDef of Object.values(INDUSTRY_THEMES)) {
    it(`${themeDef.name} meets WCAG AA (>= 4.5:1) in both Light and Dark modes`, () => {
      verifyPaletteContrast(themeDef.name, "light", themeDef.light);
      verifyPaletteContrast(themeDef.name, "dark", themeDef.dark);
    });
  }
});
