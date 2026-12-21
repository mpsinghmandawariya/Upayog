import type { BusinessCategoryCode } from "@/types/domain";

export type ThemeId = BusinessCategoryCode | "UPAYOG";

export interface ThemeTokenPalette {
  background: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  accent: string;
  accentForeground: string;
  sidebarBg: string;
  sidebarText: string;
  sidebarMuted: string;
  sidebarAccent: string;
  success: string;
  successForeground: string;
  warning: string;
  warningForeground: string;
  error: string;
  errorForeground: string;
}

export interface IndustryThemeDefinition {
  id: ThemeId;
  name: string;
  tagline: string;
  materials: string[];
  visualSignature: string;
  borderRadius: string;
  light: ThemeTokenPalette;
  dark: ThemeTokenPalette;
}

export const INDUSTRY_THEMES: Record<ThemeId, IndustryThemeDefinition> = {
  UPAYOG: {
    id: "UPAYOG",
    name: "Upayog Core",
    tagline: "Alabaster · Obsidian Ink · Burnt Amber",
    materials: ["Alabaster Paper", "Obsidian Ink", "Terracotta Seal"],
    visualSignature: "Editorial Indian commerce ledger aesthetic — crisp paper surfaces and high-contrast ink.",
    borderRadius: "0.625rem",
    light: {
      background: "#FBF9F5",
      surface: "#FFFFFF",
      surfaceMuted: "#F2EDE4",
      border: "#DCD3C4",
      text: "#1B1917",
      textMuted: "#595249",
      primary: "#9A3412",
      primaryForeground: "#FFFFFF",
      secondary: "#EAE2D3",
      secondaryForeground: "#1B1917",
      accent: "#78350F",
      accentForeground: "#FFFBEB",
      sidebarBg: "#1F1B18",
      sidebarText: "#F7F3EC",
      sidebarMuted: "#B7ADA0",
      sidebarAccent: "#D97745",
      success: "#166534",
      successForeground: "#FFFFFF",
      warning: "#92400E",
      warningForeground: "#FFFFFF",
      error: "#991B1B",
      errorForeground: "#FFFFFF"
    },
    dark: {
      background: "#141210",
      surface: "#1D1A17",
      surfaceMuted: "#27231E",
      border: "#3B342D",
      text: "#F5F0E8",
      textMuted: "#BDB3A6",
      primary: "#E07A48",
      primaryForeground: "#141210",
      secondary: "#2C2722",
      secondaryForeground: "#F5F0E8",
      accent: "#EAB308",
      accentForeground: "#141210",
      sidebarBg: "#0D0B0A",
      sidebarText: "#F5F0E8",
      sidebarMuted: "#A89E90",
      sidebarAccent: "#E07A48",
      success: "#4ADE80",
      successForeground: "#0D160F",
      warning: "#FBBF24",
      warningForeground: "#141210",
      error: "#F87171",
      errorForeground: "#141210"
    }
  },
  TEXTILE: {
    id: "TEXTILE",
    name: "Textile & Clothing",
    tagline: "Burnt Sienna · Clay · Oatmeal",
    materials: ["Unbleached Oatmeal Linen", "Kiln-Fired Clay", "Burnt Sienna Dye"],
    visualSignature: "Warm, crafted, fabric-inspired identity with soft woven linen warmth and tactile sienna actions.",
    borderRadius: "0.75rem",
    light: {
      background: "#F6F1E9",
      surface: "#FFFDF9",
      surfaceMuted: "#ECE3D5",
      border: "#D8CBB8",
      text: "#2A1F1A",
      textMuted: "#614F45",
      primary: "#9C3D1F",
      primaryForeground: "#FFFFFF",
      secondary: "#E6D5C3",
      secondaryForeground: "#2A1F1A",
      accent: "#7C4A33",
      accentForeground: "#FFFDF9",
      sidebarBg: "#2C1D17",
      sidebarText: "#F7EFE6",
      sidebarMuted: "#CBB8AA",
      sidebarAccent: "#E0845E",
      success: "#2D6A4F",
      successForeground: "#FFFFFF",
      warning: "#9A5B13",
      warningForeground: "#FFFFFF",
      error: "#9E2A2B",
      errorForeground: "#FFFFFF"
    },
    dark: {
      background: "#181311",
      surface: "#221B18",
      surfaceMuted: "#2D231F",
      border: "#443630",
      text: "#F5EDE4",
      textMuted: "#C5B3A6",
      primary: "#E0825C",
      primaryForeground: "#181311",
      secondary: "#352822",
      secondaryForeground: "#F5EDE4",
      accent: "#C99672",
      accentForeground: "#181311",
      sidebarBg: "#120E0C",
      sidebarText: "#F5EDE4",
      sidebarMuted: "#B3A093",
      sidebarAccent: "#E0825C",
      success: "#6EE7B7",
      successForeground: "#121D18",
      warning: "#FBBF24",
      warningForeground: "#181311",
      error: "#FCA5A5",
      errorForeground: "#181311"
    }
  },
  JEWELLERY: {
    id: "JEWELLERY",
    name: "Jewellery",
    tagline: "Oxblood · Antique Brass · Champagne",
    materials: ["Velvet Oxblood", "Hand-Rubbed Antique Brass", "Champagne Silk"],
    visualSignature: "Rich, exclusive showroom atmosphere pairing champagne surfaces with oxblood authority and brass accents.",
    borderRadius: "0.5rem",
    light: {
      background: "#FAF4EA",
      surface: "#FFFDF8",
      surfaceMuted: "#F1E6D2",
      border: "#DECAA6",
      text: "#241418",
      textMuted: "#5F464C",
      primary: "#6E1626",
      primaryForeground: "#FFF9F0",
      secondary: "#EDE0C4",
      secondaryForeground: "#241418",
      accent: "#836119",
      accentForeground: "#FFFFFF",
      sidebarBg: "#2B0D14",
      sidebarText: "#F9EFE0",
      sidebarMuted: "#D4BEA8",
      sidebarAccent: "#E2BA5A",
      success: "#1F6347",
      successForeground: "#FFFFFF",
      warning: "#8C5810",
      warningForeground: "#FFFFFF",
      error: "#991B1B",
      errorForeground: "#FFFFFF"
    },
    dark: {
      background: "#140B0E",
      surface: "#1E1115",
      surfaceMuted: "#2A181E",
      border: "#482C34",
      text: "#F7EFE2",
      textMuted: "#CEBBA9",
      primary: "#DDA346",
      primaryForeground: "#140B0E",
      secondary: "#341C23",
      secondaryForeground: "#F7EFE2",
      accent: "#E5B869",
      accentForeground: "#140B0E",
      sidebarBg: "#0E0709",
      sidebarText: "#F7EFE2",
      sidebarMuted: "#BAA595",
      sidebarAccent: "#DDA346",
      success: "#6EE7B7",
      successForeground: "#140B0E",
      warning: "#FCD34D",
      warningForeground: "#140B0E",
      error: "#FCA5A5",
      errorForeground: "#140B0E"
    }
  },
  HARDWARE: {
    id: "HARDWARE",
    name: "Hardware",
    tagline: "Rust · Graphite · Concrete",
    materials: ["Poured Concrete", "Machined Graphite", "Oxidized Iron Rust"],
    visualSignature: "Industrial, strong, technical workbench aesthetic with sharper corners and high-clarity graphite type.",
    borderRadius: "0.375rem",
    light: {
      background: "#EAECEB",
      surface: "#F8F9F8",
      surfaceMuted: "#DCE0DF",
      border: "#B9C1BF",
      text: "#1A1D1E",
      textMuted: "#495052",
      primary: "#A83E1B",
      primaryForeground: "#FFFFFF",
      secondary: "#D5D9D8",
      secondaryForeground: "#1A1D1E",
      accent: "#374147",
      accentForeground: "#FFFFFF",
      sidebarBg: "#1E2224",
      sidebarText: "#ECEFEF",
      sidebarMuted: "#A5AFB3",
      sidebarAccent: "#E26C43",
      success: "#1E6642",
      successForeground: "#FFFFFF",
      warning: "#94520B",
      warningForeground: "#FFFFFF",
      error: "#9B1C1C",
      errorForeground: "#FFFFFF"
    },
    dark: {
      background: "#131617",
      surface: "#1C2022",
      surfaceMuted: "#262B2E",
      border: "#3B4246",
      text: "#ECEFEF",
      textMuted: "#ACB5B8",
      primary: "#E67951",
      primaryForeground: "#131617",
      secondary: "#2B3134",
      secondaryForeground: "#ECEFEF",
      accent: "#9AA8AF",
      accentForeground: "#131617",
      sidebarBg: "#0E1011",
      sidebarText: "#ECEFEF",
      sidebarMuted: "#9BA5A8",
      sidebarAccent: "#E67951",
      success: "#6EE7B7",
      successForeground: "#131617",
      warning: "#FBBF24",
      warningForeground: "#131617",
      error: "#FCA5A5",
      errorForeground: "#131617"
    }
  },
  GROCERY: {
    id: "GROCERY",
    name: "Grocery & Kirana",
    tagline: "Olive · Mustard · Parchment",
    materials: ["Pressed Olive Leaf", "Turmeric Mustard", "Organic Kraft Parchment"],
    visualSignature: "Fresh, earthy, approachable neighbourhood grocer identity built on sun-warmed parchment and olive tones.",
    borderRadius: "0.75rem",
    light: {
      background: "#F6F2E4",
      surface: "#FFFDF6",
      surfaceMuted: "#EAE3CA",
      border: "#CFC49E",
      text: "#212516",
      textMuted: "#535A3C",
      primary: "#4A5D23",
      primaryForeground: "#FFFFFF",
      secondary: "#E6DAAC",
      secondaryForeground: "#212516",
      accent: "#845D09",
      accentForeground: "#FFFFFF",
      sidebarBg: "#252E15",
      sidebarText: "#F5F1E2",
      sidebarMuted: "#BDC2A5",
      sidebarAccent: "#DDB03E",
      success: "#2F6B2F",
      successForeground: "#FFFFFF",
      warning: "#8C5808",
      warningForeground: "#FFFFFF",
      error: "#9E2A2B",
      errorForeground: "#FFFFFF"
    },
    dark: {
      background: "#14170E",
      surface: "#1D2115",
      surfaceMuted: "#272D1C",
      border: "#3F472E",
      text: "#F2EEDC",
      textMuted: "#BCBE9D",
      primary: "#DCB346",
      primaryForeground: "#14170E",
      secondary: "#2C331F",
      secondaryForeground: "#F2EEDC",
      accent: "#9FBC5B",
      accentForeground: "#14170E",
      sidebarBg: "#0E100A",
      sidebarText: "#F2EEDC",
      sidebarMuted: "#A8AC8A",
      sidebarAccent: "#DCB346",
      success: "#86EFAC",
      successForeground: "#14170E",
      warning: "#FDE047",
      warningForeground: "#14170E",
      error: "#FCA5A5",
      errorForeground: "#14170E"
    }
  },
  MEDICAL: {
    id: "MEDICAL",
    name: "Medical & Pharmacy",
    tagline: "Deep Teal · Sage · Ivory",
    materials: ["Deep Apothecary Teal", "Botanical Sage", "Clean Porcelain Ivory"],
    visualSignature: "Calm, precise, trustworthy clinical pharmacy UI with airy ivory spacing and disciplined teal controls.",
    borderRadius: "0.625rem",
    light: {
      background: "#F5F7F2",
      surface: "#FFFFFF",
      surfaceMuted: "#E5ECE6",
      border: "#C4D4C8",
      text: "#112423",
      textMuted: "#405B57",
      primary: "#0F5C5B",
      primaryForeground: "#FFFFFF",
      secondary: "#D6E5DB",
      secondaryForeground: "#112423",
      accent: "#3A6B59",
      accentForeground: "#FFFFFF",
      sidebarBg: "#0E3232",
      sidebarText: "#EFF6F3",
      sidebarMuted: "#A2C2BD",
      sidebarAccent: "#78C2AD",
      success: "#176B45",
      successForeground: "#FFFFFF",
      warning: "#94570A",
      warningForeground: "#FFFFFF",
      error: "#A31D24",
      errorForeground: "#FFFFFF"
    },
    dark: {
      background: "#0D1616",
      surface: "#132020",
      surfaceMuted: "#1B2D2C",
      border: "#2B4442",
      text: "#EAF3F0",
      textMuted: "#A0BCB6",
      primary: "#5EC0B6",
      primaryForeground: "#0D1616",
      secondary: "#1F3433",
      secondaryForeground: "#EAF3F0",
      accent: "#8EC9AB",
      accentForeground: "#0D1616",
      sidebarBg: "#091010",
      sidebarText: "#EAF3F0",
      sidebarMuted: "#8EADAA",
      sidebarAccent: "#5EC0B6",
      success: "#6EE7B7",
      successForeground: "#0D1616",
      warning: "#FCD34D",
      warningForeground: "#0D1616",
      error: "#FCA5A5",
      errorForeground: "#0D1616"
    }
  },
  RENTAL: {
    id: "RENTAL",
    name: "Rental & Property",
    tagline: "Forest · Stone · Copper",
    materials: ["Architectural Limestone", "Deep Pine Forest", "Patinated Copper"],
    visualSignature: "Architectural, grounded, portfolio-grade real estate & equipment management aesthetic.",
    borderRadius: "0.5rem",
    light: {
      background: "#F2F1EC",
      surface: "#FCFBF8",
      surfaceMuted: "#E4E2D9",
      border: "#C9C5B6",
      text: "#17221B",
      textMuted: "#4B584E",
      primary: "#1F4A33",
      primaryForeground: "#FFFFFF",
      secondary: "#E3DDD3",
      secondaryForeground: "#17221B",
      accent: "#9A4D28",
      accentForeground: "#FFFFFF",
      sidebarBg: "#162C20",
      sidebarText: "#F2F0E8",
      sidebarMuted: "#ACC0B4",
      sidebarAccent: "#DC8557",
      success: "#1E6642",
      successForeground: "#FFFFFF",
      warning: "#94540B",
      warningForeground: "#FFFFFF",
      error: "#991B1B",
      errorForeground: "#FFFFFF"
    },
    dark: {
      background: "#111613",
      surface: "#19211C",
      surfaceMuted: "#222D26",
      border: "#36463D",
      text: "#EFECE4",
      textMuted: "#ACB8B0",
      primary: "#DC8557",
      primaryForeground: "#111613",
      secondary: "#25322A",
      secondaryForeground: "#EFECE4",
      accent: "#6BB288",
      accentForeground: "#111613",
      sidebarBg: "#0B0F0D",
      sidebarText: "#EFECE4",
      sidebarMuted: "#9BA9A0",
      sidebarAccent: "#DC8557",
      success: "#6EE7B7",
      successForeground: "#111613",
      warning: "#FBBF24",
      warningForeground: "#111613",
      error: "#FCA5A5",
      errorForeground: "#111613"
    }
  },
  GOLD_LOAN: {
    id: "GOLD_LOAN",
    name: "Gold Loan",
    tagline: "Midnight Plum · Copper · Warm Grey",
    materials: ["Midnight Plum Velvet", "Secured Vault Copper", "Warm Dove Grey"],
    visualSignature: "Discreet, private-banking financial atmosphere built around midnight plum and warm metallic copper.",
    borderRadius: "0.5rem",
    light: {
      background: "#F3F1F0",
      surface: "#FCFBFA",
      surfaceMuted: "#E7E2E3",
      border: "#CCC4C6",
      text: "#221822",
      textMuted: "#594C58",
      primary: "#4A2346",
      primaryForeground: "#FAF7F5",
      secondary: "#E6DFDD",
      secondaryForeground: "#221822",
      accent: "#96512B",
      accentForeground: "#FFFFFF",
      sidebarBg: "#2A1429",
      sidebarText: "#F5EFF3",
      sidebarMuted: "#C8B6C6",
      sidebarAccent: "#DC8C61",
      success: "#1E6642",
      successForeground: "#FFFFFF",
      warning: "#94520B",
      warningForeground: "#FFFFFF",
      error: "#9B1C1C",
      errorForeground: "#FFFFFF"
    },
    dark: {
      background: "#140E14",
      surface: "#1E151E",
      surfaceMuted: "#291E29",
      border: "#443244",
      text: "#F4EFF2",
      textMuted: "#C3B6C1",
      primary: "#DE9266",
      primaryForeground: "#140E14",
      secondary: "#2F222F",
      secondaryForeground: "#F4EFF2",
      accent: "#CCA0C8",
      accentForeground: "#140E14",
      sidebarBg: "#0D090D",
      sidebarText: "#F4EFF2",
      sidebarMuted: "#B0A2AE",
      sidebarAccent: "#DE9266",
      success: "#6EE7B7",
      successForeground: "#140E14",
      warning: "#FCD34D",
      warningForeground: "#140E14",
      error: "#FCA5A5",
      errorForeground: "#140E14"
    }
  },
  MOBILE: {
    id: "MOBILE",
    name: "Mobile & Electronics",
    tagline: "Petrol Teal · Acid Lime · Charcoal",
    materials: ["Anodized Charcoal", "Petrol Teal Glass", "Precision Acid Lime"],
    visualSignature: "Modern, precise, technology-led hardware console pairing matte charcoal and petrol teal with crisp lime highlights.",
    borderRadius: "0.375rem",
    light: {
      background: "#EFF2F2",
      surface: "#FFFFFF",
      surfaceMuted: "#E0E6E6",
      border: "#BFCACA",
      text: "#14191A",
      textMuted: "#425053",
      primary: "#0F4C5C",
      primaryForeground: "#FFFFFF",
      secondary: "#D6E2DF",
      secondaryForeground: "#14191A",
      accent: "#A3E635",
      accentForeground: "#14191A",
      sidebarBg: "#161B1D",
      sidebarText: "#EDF2F2",
      sidebarMuted: "#A2B0B3",
      sidebarAccent: "#A3E635",
      success: "#166534",
      successForeground: "#FFFFFF",
      warning: "#92400E",
      warningForeground: "#FFFFFF",
      error: "#991B1B",
      errorForeground: "#FFFFFF"
    },
    dark: {
      background: "#101415",
      surface: "#171D1F",
      surfaceMuted: "#21292C",
      border: "#344044",
      text: "#EDF2F2",
      textMuted: "#A4B3B6",
      primary: "#A3E635",
      primaryForeground: "#101415",
      secondary: "#1F2A2E",
      secondaryForeground: "#EDF2F2",
      accent: "#4BB2CB",
      accentForeground: "#101415",
      sidebarBg: "#0A0D0E",
      sidebarText: "#EDF2F2",
      sidebarMuted: "#92A2A5",
      sidebarAccent: "#A3E635",
      success: "#86EFAC",
      successForeground: "#101415",
      warning: "#FDE047",
      warningForeground: "#101415",
      error: "#FCA5A5",
      errorForeground: "#101415"
    }
  },
  ELECTRICAL: {
    id: "ELECTRICAL",
    name: "Electrical Shop",
    tagline: "Deep Mineral Slate · Tungsten Amber · Chalk",
    materials: ["Switchgear Slate", "Tungsten Filament Amber", "Insulator Chalk"],
    visualSignature: "Engineered technical switchgear styling combining mineral slate surfaces with warm tungsten indicators.",
    borderRadius: "0.375rem",
    light: {
      background: "#F3F2ED",
      surface: "#FFFFFF",
      surfaceMuted: "#E4E2D8",
      border: "#C5C2B6",
      text: "#18202B",
      textMuted: "#4B5666",
      primary: "#1F2D3D",
      primaryForeground: "#FFFFFF",
      secondary: "#E6DFCE",
      secondaryForeground: "#18202B",
      accent: "#9C4908",
      accentForeground: "#FFFFFF",
      sidebarBg: "#19222E",
      sidebarText: "#F2F1EC",
      sidebarMuted: "#A6B2C2",
      sidebarAccent: "#F59E0B",
      success: "#166534",
      successForeground: "#FFFFFF",
      warning: "#92400E",
      warningForeground: "#FFFFFF",
      error: "#991B1B",
      errorForeground: "#FFFFFF"
    },
    dark: {
      background: "#10151C",
      surface: "#171F29",
      surfaceMuted: "#202B38",
      border: "#334254",
      text: "#F0EFEA",
      textMuted: "#A9B5C4",
      primary: "#F59E0B",
      primaryForeground: "#10151C",
      secondary: "#24303F",
      secondaryForeground: "#F0EFEA",
      accent: "#83AED8",
      accentForeground: "#10151C",
      sidebarBg: "#0B0F14",
      sidebarText: "#F0EFEA",
      sidebarMuted: "#93A2B5",
      sidebarAccent: "#F59E0B",
      success: "#6EE7B7",
      successForeground: "#10151C",
      warning: "#FDE047",
      warningForeground: "#10151C",
      error: "#FCA5A5",
      errorForeground: "#10151C"
    }
  },
  WHOLESALE: {
    id: "WHOLESALE",
    name: "Wholesale Distributor",
    tagline: "Espresso · Kraft Sand · Terracotta Seal",
    materials: ["Shipping Kraft", "Dark Espresso Ink", "Terracotta Wax Seal"],
    visualSignature: "High-volume dispatch manifest UI anchored in espresso typography, kraft paper cards, and terracotta seals.",
    borderRadius: "0.5rem",
    light: {
      background: "#F4EFE6",
      surface: "#FFFDF9",
      surfaceMuted: "#E8DEC9",
      border: "#CEC0A7",
      text: "#241912",
      textMuted: "#5B4A3E",
      primary: "#3F2A1D",
      primaryForeground: "#FFFDF9",
      secondary: "#E6DAC8",
      secondaryForeground: "#241912",
      accent: "#9C3F1E",
      accentForeground: "#FFFFFF",
      sidebarBg: "#2A1C13",
      sidebarText: "#F6EFE4",
      sidebarMuted: "#C7B5A5",
      sidebarAccent: "#DF8154",
      success: "#1F6347",
      successForeground: "#FFFFFF",
      warning: "#94520B",
      warningForeground: "#FFFFFF",
      error: "#991B1B",
      errorForeground: "#FFFFFF"
    },
    dark: {
      background: "#15100C",
      surface: "#1F1812",
      surfaceMuted: "#2B2119",
      border: "#44362B",
      text: "#F5EDE1",
      textMuted: "#C4B4A2",
      primary: "#E28E5F",
      primaryForeground: "#15100C",
      secondary: "#31261D",
      secondaryForeground: "#F5EDE1",
      accent: "#D4B894",
      accentForeground: "#15100C",
      sidebarBg: "#0E0A08",
      sidebarText: "#F5EDE1",
      sidebarMuted: "#B09E8B",
      sidebarAccent: "#E28E5F",
      success: "#6EE7B7",
      successForeground: "#15100C",
      warning: "#FCD34D",
      warningForeground: "#15100C",
      error: "#FCA5A5",
      errorForeground: "#15100C"
    }
  },
  OTHER: {
    id: "OTHER",
    name: "Custom Business",
    tagline: "Alabaster · Obsidian Ink · Burnt Amber",
    materials: ["Alabaster Paper", "Obsidian Ink", "Terracotta Seal"],
    visualSignature: "Flexible editorial SaaS workspace matching the core Upayog design language.",
    borderRadius: "0.625rem",
    light: {
      background: "#FBF9F5",
      surface: "#FFFFFF",
      surfaceMuted: "#F2EDE4",
      border: "#DCD3C4",
      text: "#1B1917",
      textMuted: "#595249",
      primary: "#9A3412",
      primaryForeground: "#FFFFFF",
      secondary: "#EAE2D3",
      secondaryForeground: "#1B1917",
      accent: "#78350F",
      accentForeground: "#FFFBEB",
      sidebarBg: "#1F1B18",
      sidebarText: "#F7F3EC",
      sidebarMuted: "#B7ADA0",
      sidebarAccent: "#D97745",
      success: "#166534",
      successForeground: "#FFFFFF",
      warning: "#92400E",
      warningForeground: "#FFFFFF",
      error: "#991B1B",
      errorForeground: "#FFFFFF"
    },
    dark: {
      background: "#141210",
      surface: "#1D1A17",
      surfaceMuted: "#27231E",
      border: "#3B342D",
      text: "#F5F0E8",
      textMuted: "#BDB3A6",
      primary: "#E07A48",
      primaryForeground: "#141210",
      secondary: "#2C2722",
      secondaryForeground: "#F5F0E8",
      accent: "#EAB308",
      accentForeground: "#141210",
      sidebarBg: "#0D0B0A",
      sidebarText: "#F5F0E8",
      sidebarMuted: "#A89E90",
      sidebarAccent: "#E07A48",
      success: "#4ADE80",
      successForeground: "#0D160F",
      warning: "#FBBF24",
      warningForeground: "#141210",
      error: "#F87171",
      errorForeground: "#141210"
    }
  }
};

export function resolveIndustryTheme(id?: string | null): IndustryThemeDefinition {
  if (id && id in INDUSTRY_THEMES) {
    return INDUSTRY_THEMES[id as ThemeId];
  }
  return INDUSTRY_THEMES.UPAYOG;
}

/**
 * Converts #RRGGBB hex into space-separated HSL channels ("H S% L%") for Tailwind CSS variables.
 */
export function hexToHslChannels(hex: string): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

function channelRelativeLuminance(c8: number): number {
  const s = c8 / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function getRelativeLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (
    0.2126 * channelRelativeLuminance(r) +
    0.7152 * channelRelativeLuminance(g) +
    0.0722 * channelRelativeLuminance(b)
  );
}

export function computeWcagContrastRatio(hexA: string, hexB: string): number {
  const lumA = getRelativeLuminance(hexA);
  const lumB = getRelativeLuminance(hexB);
  const bright = Math.max(lumA, lumB);
  const dark = Math.min(lumA, lumB);
  return Number(((bright + 0.05) / (dark + 0.05)).toFixed(2));
}

export function applyThemeTokensToElement(
  target: HTMLElement,
  themeDef: IndustryThemeDefinition,
  mode: "light" | "dark"
): void {
  const p = mode === "dark" ? themeDef.dark : themeDef.light;
  target.style.setProperty("--background", hexToHslChannels(p.background));
  target.style.setProperty("--foreground", hexToHslChannels(p.text));
  target.style.setProperty("--card", hexToHslChannels(p.surface));
  target.style.setProperty("--card-foreground", hexToHslChannels(p.text));
  target.style.setProperty("--popover", hexToHslChannels(p.surface));
  target.style.setProperty("--popover-foreground", hexToHslChannels(p.text));
  target.style.setProperty("--primary", hexToHslChannels(p.primary));
  target.style.setProperty("--primary-foreground", hexToHslChannels(p.primaryForeground));
  target.style.setProperty("--secondary", hexToHslChannels(p.secondary));
  target.style.setProperty("--secondary-foreground", hexToHslChannels(p.secondaryForeground));
  target.style.setProperty("--muted", hexToHslChannels(p.surfaceMuted));
  target.style.setProperty("--muted-foreground", hexToHslChannels(p.textMuted));
  target.style.setProperty("--accent", hexToHslChannels(p.accent));
  target.style.setProperty("--accent-foreground", hexToHslChannels(p.accentForeground));
  target.style.setProperty("--destructive", hexToHslChannels(p.error));
  target.style.setProperty("--destructive-foreground", hexToHslChannels(p.errorForeground));
  target.style.setProperty("--border", hexToHslChannels(p.border));
  target.style.setProperty("--input", hexToHslChannels(p.border));
  target.style.setProperty("--ring", hexToHslChannels(p.primary));
  target.style.setProperty("--radius", themeDef.borderRadius);

  // Extended platform design tokens
  target.style.setProperty("--sidebar-bg", p.sidebarBg);
  target.style.setProperty("--sidebar-fg", p.sidebarText);
  target.style.setProperty("--sidebar-muted", p.sidebarMuted);
  target.style.setProperty("--sidebar-accent", p.sidebarAccent);
  target.style.setProperty("--status-success", p.success);
  target.style.setProperty("--status-warning", p.warning);
  target.style.setProperty("--status-error", p.error);
  target.dataset.industryTheme = themeDef.id;
}
