import { useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Eye,
  Layers,
  Moon,
  Palette,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun
} from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { BusinessCategoryIcon } from "@/components/common/BusinessCategoryIcon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  applyThemeTokensToElement,
  computeWcagContrastRatio,
  INDUSTRY_THEMES,
  type IndustryThemeDefinition,
  type ThemeId
} from "@/design-system/industryThemes";
import { useTheme } from "@/hooks/useTheme";
import { cn } from "@/utils/cn";

interface IndustrySampleData {
  businessName: string;
  branchTag: string;
  primaryAction: string;
  secondaryAction: string;
  kpis: Array<{ label: string; value: string; note: string }>;
  columns: [string, string, string, string];
  rows: Array<[string, string, string, string]>;
  alertTitle: string;
  alertBody: string;
}

const INDUSTRY_SAMPLES: Record<ThemeId, IndustrySampleData> = {
  UPAYOG: {
    businessName: "Upayog Enterprise Group",
    branchTag: "HQ · Multi-Entity Ledger",
    primaryAction: "New Transaction",
    secondaryAction: "Export Audit",
    kpis: [
      { label: "Consolidated Revenue", value: "₹18,42,500", note: "+14.2% vs last month" },
      { label: "Active Businesses", value: "4", note: "Strict tenant isolation" },
      { label: "Trial Balance", value: "Balanced", note: "Zero float drift (paise)" }
    ],
    columns: ["Workspace", "Category", "Monthly Volume", "Status"],
    rows: [
      ["ABC Textile", "TEXTILE", "₹7,80,400", "GST Ready"],
      ["ABC Jewellery", "JEWELLERY", "₹6,12,000", "22K Rate Synced"],
      ["ABC Properties", "RENTAL", "₹4,50,100", "94% Collected"]
    ],
    alertTitle: "Unified Multi-Business Control",
    alertBody: "Switch seamlessly between businesses while retaining distinct colour identities and isolated databases."
  },
  TEXTILE: {
    businessName: "ABC Textile & Looms",
    branchTag: "Ring Road Market · Surat",
    primaryAction: "Create Wholesale Bill",
    secondaryAction: "Share WhatsApp E-Bill",
    kpis: [
      { label: "Fabric Dispatch Today", value: "1,240 m", note: "18 retail parties billed" },
      { label: "Bale & Roll Stock", value: "₹9,64,200", note: "142 SKUs across 2 godowns" },
      { label: "Retailer Receivables", value: "₹1,48,500", note: "5 bills due this week" }
    ],
    columns: ["Lot / Design", "Fabric & Size", "Wholesale Rate", "Balance"],
    rows: [
      ["LOT-884 Banarasi Silk", "Pure Silk · 5.5m", "₹1,450 / m", "320 m"],
      ["LOT-412 Linen Kurta Set", "Flax Linen · M–XXL", "₹680 / pc", "84 pcs"],
      ["LOT-209 Cotton Poplin", "40s Cotton · Roll", "₹195 / m", "640 m"]
    ],
    alertTitle: "Crafted Material Palette",
    alertBody: "Oatmeal linen surfaces paired with kiln-fired clay and burnt sienna keep long wholesale billing sessions warm and readable."
  },
  JEWELLERY: {
    businessName: "ABC Jewellers & Bullion",
    branchTag: "Zaveri Bazaar · HUID Certified",
    primaryAction: "New Jewellery Bill",
    secondaryAction: "Share Catalogue",
    kpis: [
      { label: "Today 22K Rate", value: "₹7,180 / g", note: "24K: ₹7,830 / g · Updated 09:30" },
      { label: "Showroom Inventory", value: "₹46,85,000", note: "651.400 g net gold weight" },
      { label: "Catalogue Shares", value: "38", note: "14 WhatsApp enquiries today" }
    ],
    columns: ["Ornament", "Purity & HUID", "Net / Stone Wt", "Valuation (incl. 3% GST)"],
    rows: [
      ["Bridal Kundan Choker", "22K · HUID9X2", "42.150 g / 3.20 g", "₹3,36,420"],
      ["Antique Temple Bangles", "22K · HUID4K8", "28.400 g / 0.00 g", "₹2,24,810"],
      ["Solitaire Band Ring", "18K · HUID1M7", "5.820 g / 0.45 g", "₹54,190"]
    ],
    alertTitle: "Showroom Luxury Identity",
    alertBody: "Champagne silk surfaces, oxblood velvet controls, and antique brass highlights elevate bridal catalogue and rate screens."
  },
  HARDWARE: {
    businessName: "ABC Industrial Hardware",
    branchTag: "MIDC Industrial Estate · Pune",
    primaryAction: "Contractor GST Bill",
    secondaryAction: "Transfer Stock",
    kpis: [
      { label: "Daily Dispatch", value: "₹2,14,800", note: "31 contractor & retail bills" },
      { label: "Low-Stock Fasteners", value: "6 SKUs", note: "Anchor bolts & M12 nuts" },
      { label: "Supplier Payables", value: "₹84,000", note: "2 purchase bills due" }
    ],
    columns: ["SKU / Spec", "Unit & Grade", "On Hand", "Selling Rate"],
    rows: [
      ["HD-SS304 Hex Bolt M12", "Box (100 pcs) · SS304", "42 boxes", "₹1,280"],
      ["PVC Conduit Pipe 25mm", "Meter · Heavy Gauge", "1,400 m", "₹64 / m"],
      ["Bosch Angle Grinder GWS", "Piece · 850W", "11 pcs", "₹3,890"]
    ],
    alertTitle: "Technical Concrete & Graphite UI",
    alertBody: "High-clarity concrete panels and crisp iron-rust action buttons prevent visual fatigue across dense SKU specifications."
  },
  GROCERY: {
    businessName: "ABC Fresh Kirana & Mart",
    branchTag: "Civil Lines · Fast POS",
    primaryAction: "Open Fast POS",
    secondaryAction: "Expiry Alerts",
    kpis: [
      { label: "Today Counter Sales", value: "₹58,920", note: "164 customer checkouts" },
      { label: "Perishable Alerts", value: "4 Batches", note: "Expiring within 14 days" },
      { label: "UPI / Cash Split", value: "68% / 32%", note: "Zero reconciliation mismatch" }
    ],
    columns: ["Item & Batch", "Weight / Pack", "Stock", "MRP / Selling"],
    rows: [
      ["Sharbati Wheat Flour", "10 kg Bag · B44", "38 bags", "₹465"],
      ["Cold-Pressed Mustard Oil", "1 L Bottle · B19", "72 l", "₹210"],
      ["Organic Toor Dal", "1 kg Packet · B08", "94 pkts", "₹168"]
    ],
    alertTitle: "Earthy Parchment & Olive Tone",
    alertBody: "Warm unbleached parchment and olive greens keep fast-moving weight billing calm, natural, and instantly scannable."
  },
  MEDICAL: {
    businessName: "ABC Care Pharmacy",
    branchTag: "Hospital Chowk · Drug Lic. Verified",
    primaryAction: "Dispense Rx Bill",
    secondaryAction: "Batch Expiry Log",
    kpis: [
      { label: "Rx Verified Bills", value: "89", note: "100% Schedule H compliant" },
      { label: "Batches Expiring (60d)", value: "3", note: "Flagged for supplier return" },
      { label: "Daily Margin", value: "21.4%", note: "Net of GST input credit" }
    ],
    columns: ["Medicine & Batch", "Schedule / Mfg", "Expiry", "Stock"],
    rows: [
      ["Azithromycin 500mg", "Schedule H · Cipla", "Nov 2027", "140 strips"],
      ["Metformin SR 500mg", "OTC/Rx · Sun Pharma", "Aug 2027", "210 strips"],
      ["Digital Nebulizer Pro", "Device · Omron", "Warranty 24m", "9 units"]
    ],
    alertTitle: "Clinical Deep Teal & Ivory Precision",
    alertBody: "Ivory surfaces and deep apothecary teal enforce calm accuracy for prescription verification and batch expiry workflows."
  },
  RENTAL: {
    businessName: "ABC Properties & Rentals",
    branchTag: "Commercial · Houses · Machinery",
    primaryAction: "New Agreement",
    secondaryAction: "Collect Rent",
    kpis: [
      { label: "Portfolio Occupancy", value: "91.6%", note: "22 of 24 units & machines active" },
      { label: "Rent Collected (Dec)", value: "₹4,85,000", note: "₹42,000 pending via UPI link" },
      { label: "Deposits Held", value: "₹14,50,000", note: "Tracked in liability ledger" }
    ],
    columns: ["Asset & Category", "Tenant", "Monthly Rent", "Schedule Status"],
    rows: [
      ["Shop #14 Ground Floor · SHOP", "Mohan Traders", "₹25,000", "Paid (UPI)"],
      ["Villa 302 Sector 14 · HOUSE", "Anita Verma", "₹32,000", "Due 05 Jan"],
      ["JCB Backhoe #09 · MACHINERY", "Apex Infra", "₹95,000", "Partial Due"]
    ],
    alertTitle: "Architectural Forest, Stone & Copper",
    alertBody: "Limestone cards, forest green authority, and copper accents frame properties, leases, and equipment cleanly."
  },
  GOLD_LOAN: {
    businessName: "ABC Swarna Gold Finance",
    branchTag: "Vault #1 · Encrypted KYC",
    primaryAction: "Sanction Gold Loan",
    secondaryAction: "Record Interest",
    kpis: [
      { label: "Active Loan Book", value: "₹64,20,000", note: "41 active pledged lockers" },
      { label: "Monthly Interest Yield", value: "₹96,300", note: "Avg 1.50% / mo · 68% LTV" },
      { label: "Encrypted KYC Guard", value: "AES-256", note: "Masked Aadhaar/PAN by default" }
    ],
    columns: ["Loan ID & Borrower", "Pledged Net Wt", "Principal Due", "Monthly Interest"],
    rows: [
      ["GL-8841 · Suresh K. (****9012)", "22K · 42.500 g", "₹1,80,000", "₹2,700"],
      ["GL-8839 · Meena D. (****4418)", "22K · 19.200 g", "₹85,000", "₹1,275"],
      ["GL-8822 · Harish P. (****7710)", "24K · 60.000 g", "₹2,90,000", "₹4,350"]
    ],
    alertTitle: "Discreet Midnight Plum & Copper Vault",
    alertBody: "Warm grey surfaces and midnight plum authority create private-banking discretion for gold collateral and KYC."
  },
  MOBILE: {
    businessName: "ABC Mobility & Tech Hub",
    branchTag: "IMEI & Warranty Console",
    primaryAction: "New Device Sale",
    secondaryAction: "Lookup IMEI",
    kpis: [
      { label: "Devices Sold (Month)", value: "64", note: "IMEI-serialized & GST billed" },
      { label: "Active Accessories", value: "318 SKUs", note: "Chargers, TWS, cases" },
      { label: "Gross Device Margin", value: "₹2,48,900", note: "12.8% blended margin" }
    ],
    columns: ["Model & Storage", "IMEI / Serial", "Warranty", "Selling Price"],
    rows: [
      ["Pixel 9 Pro · 256GB", "358912044112981", "12 Months", "₹99,999"],
      ["Galaxy S25 · 256GB", "354498112004512", "12 Months", "₹80,999"],
      ["65W GaN Fast Charger", "SN-GAN65-9941", "6 Months", "₹2,499"]
    ],
    alertTitle: "Petrol Teal, Acid Lime & Charcoal",
    alertBody: "Matte charcoal precision and petrol teal controls paired with acid-lime highlights built for fast electronics counters."
  },
  ELECTRICAL: {
    businessName: "ABC Power & Switchgear",
    branchTag: "Commercial Electricals",
    primaryAction: "Generate GST Bill",
    secondaryAction: "Warranty Check",
    kpis: [
      { label: "Monthly Turnover", value: "₹6,15,400", note: "Switchgear, cables & lighting" },
      { label: "Cable Roll Stock", value: "8,400 m", note: "1.5mm to 16mm copper" },
      { label: "Warranty Claims", value: "2 Open", note: "Tracked by serial number" }
    ],
    columns: ["Item", "Voltage / Spec", "Stock", "Rate"],
    rows: [
      ["Finolex FR Wire 2.5 sqmm", "1100V · 90m Coil", "65 coils", "₹2,640"],
      ["Schneider MCB 32A SP", "240V · 10kA", "110 pcs", "₹345"],
      ["Havells 20W LED Batten", "220V · 24m Warr.", "88 pcs", "₹410"]
    ],
    alertTitle: "Slate & Tungsten Engineering UI",
    alertBody: "Deep mineral slate panels with high-visibility tungsten amber accents for technical wattage and voltage specs."
  },
  WHOLESALE: {
    businessName: "ABC Regional Distributors",
    branchTag: "B2B Market Route #4",
    primaryAction: "Create Dispatch Bill",
    secondaryAction: "Merchant Ledger",
    kpis: [
      { label: "Dispatched This Week", value: "₹14,20,000", note: "48 retailer invoices" },
      { label: "Merchant Field Staff", value: "7 Active", note: "Route sales tracked" },
      { label: "Credit Due > 15d", value: "₹1,12,000", note: "Automated WhatsApp alerts" }
    ],
    columns: ["Retailer", "Route / Merchant", "Bill Value", "Credit Balance"],
    rows: [
      ["Kiran Super Market", "Route A · Ramesh", "₹68,400", "₹18,400"],
      ["Patel General Store", "Route B · Suresh", "₹44,200", "Paid"],
      ["Metro Kirana Hub", "Route A · Ramesh", "₹92,150", "₹32,150"]
    ],
    alertTitle: "Espresso & Kraft Dispatch Ledger",
    alertBody: "Grounded kraft paper surfaces and espresso ink typography built for high-volume B2B market distribution."
  },
  OTHER: {
    businessName: "ABC Custom Ventures",
    branchTag: "Configurable Modules",
    primaryAction: "New Invoice",
    secondaryAction: "Manage Catalog",
    kpis: [
      { label: "Monthly Revenue", value: "₹3,40,000", note: "Custom units & GST enabled" },
      { label: "Active Customers", value: "128", note: "Ledger balances synced" },
      { label: "Pending Tasks", value: "3", note: "Low stock & reminders" }
    ],
    columns: ["Service / Item", "Unit", "Stock", "Rate"],
    rows: [
      ["Custom Fabrication Unit", "piece", "24", "₹4,500"],
      ["Maintenance Retainer", "custom", "Active", "₹12,000"],
      ["Spare Kit Standard", "box", "15", "₹1,850"]
    ],
    alertTitle: "Modular Upayog Core Theme",
    alertBody: "Clean alabaster surfaces and burnt amber actions ready for any specialized business configuration."
  }
};

function ContrastRow({ label, fg, bg }: { label: string; fg: string; bg: string }) {
  const ratio = computeWcagContrastRatio(fg, bg);
  const pass = ratio >= 4.5;
  return (
    <div className="flex items-center justify-between rounded-md border px-2.5 py-1.5 text-xs">
      <div className="flex items-center gap-2">
        <span
          className="inline-flex h-5 w-8 items-center justify-center rounded border text-[10px] font-bold"
          style={{ backgroundColor: bg, color: fg }}
        >
          Aa
        </span>
        <span className="font-medium">{label}</span>
      </div>
      <div className="flex items-center gap-1.5 font-mono">
        <span>{ratio}:1</span>
        <Badge variant={pass ? "success" : "destructive"} className="px-1.5 py-0 text-[10px]">
          {pass ? "AA PASS" : "FAIL"}
        </Badge>
      </div>
    </div>
  );
}

function ScopedWorkspacePreview({
  themeDef,
  mode
}: {
  themeDef: IndustryThemeDefinition;
  mode: "light" | "dark";
}) {
  const previewRef = useRef<HTMLDivElement | null>(null);
  const palette = mode === "dark" ? themeDef.dark : themeDef.light;
  const sample = INDUSTRY_SAMPLES[themeDef.id];

  // Apply scoped variables directly to the preview container ref via inline CSS vars
  const scopedStyle = useMemo(() => {
    const styleObj: Record<string, string> = {};
    const fakeEl = {
      style: {
        setProperty: (k: string, v: string) => {
          styleObj[k] = v;
        }
      },
      dataset: {} as DOMStringMap
    } as unknown as HTMLElement;
    applyThemeTokensToElement(fakeEl, themeDef, mode);
    return styleObj;
  }, [themeDef, mode]);

  return (
    <div
      ref={previewRef}
      style={scopedStyle}
      className={cn(
        mode === "dark" ? "dark" : "",
        "overflow-hidden rounded-2xl border shadow-lg transition-all"
      )}
    >
      <div
        className="grid min-h-[460px] lg:grid-cols-12"
        style={{
          backgroundColor: palette.background,
          color: palette.text,
          borderColor: palette.border
        }}
      >
        {/* Industry-Themed Sidebar */}
        <aside
          className="flex flex-col justify-between p-4 lg:col-span-3"
          style={{
            backgroundColor: palette.sidebarBg,
            color: palette.sidebarText
          }}
        >
          <div className="space-y-5">
            <div className="flex items-center gap-2.5">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-lg font-bold"
                style={{
                  backgroundColor: palette.sidebarAccent,
                  color: mode === "dark" ? "#111111" : "#FFFFFF"
                }}
              >
                <BusinessCategoryIcon code={themeDef.id} className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">{sample.businessName}</p>
                <p className="truncate text-[11px]" style={{ color: palette.sidebarMuted }}>
                  {themeDef.name}
                </p>
              </div>
            </div>

            <div className="space-y-1 text-xs">
              {["Overview Dashboard", "Primary Operations", "Customers & Ledger", "Billing & GST", "Analytics"].map(
                (item, idx) => (
                  <div
                    key={item}
                    className="flex items-center justify-between rounded-md px-2.5 py-2 font-medium"
                    style={
                      idx === 0
                        ? {
                            backgroundColor: "rgba(255,255,255,0.12)",
                            borderLeft: `3px solid ${palette.sidebarAccent}`
                          }
                        : { color: palette.sidebarMuted }
                    }
                  >
                    <span>{item}</span>
                  </div>
                )
              )}
            </div>
          </div>

          <div
            className="mt-6 rounded-lg border p-2.5 text-[11px]"
            style={{ borderColor: "rgba(255,255,255,0.14)", color: palette.sidebarMuted }}
          >
            <p className="font-semibold" style={{ color: palette.sidebarText }}>
              Material Identity
            </p>
            <p className="mt-0.5">{themeDef.tagline}</p>
          </div>
        </aside>

        {/* Main Workspace Canvas */}
        <div className="flex flex-col justify-between p-5 lg:col-span-9">
          <div className="space-y-5">
            {/* Top Bar */}
            <div
              className="flex flex-col justify-between gap-3 border-b pb-4 sm:flex-row sm:items-center"
              style={{ borderColor: palette.border }}
            >
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold">{sample.businessName}</h3>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                    style={{
                      backgroundColor: palette.secondary,
                      color: palette.secondaryForeground
                    }}
                  >
                    {sample.branchTag}
                  </span>
                </div>
                <p className="mt-0.5 text-xs" style={{ color: palette.textMuted }}>
                  {themeDef.visualSignature}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="rounded-md px-3 py-1.5 text-xs font-semibold shadow-sm"
                  style={{
                    backgroundColor: palette.accent,
                    color: palette.accentForeground
                  }}
                >
                  {sample.secondaryAction}
                </button>
                <button
                  type="button"
                  className="rounded-md px-3.5 py-1.5 text-xs font-semibold shadow-sm"
                  style={{
                    backgroundColor: palette.primary,
                    color: palette.primaryForeground
                  }}
                >
                  {sample.primaryAction}
                </button>
              </div>
            </div>

            {/* KPI Cards */}
            <div className="grid gap-3 sm:grid-cols-3">
              {sample.kpis.map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-xl border p-3.5"
                  style={{
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                    borderRadius: themeDef.borderRadius
                  }}
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: palette.textMuted }}>
                    {kpi.label}
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold">{kpi.value}</p>
                  <p className="mt-1 text-[11px]" style={{ color: palette.textMuted }}>
                    {kpi.note}
                  </p>
                </div>
              ))}
            </div>

            {/* Table + Status Chips */}
            <div
              className="overflow-hidden rounded-xl border"
              style={{
                backgroundColor: palette.surface,
                borderColor: palette.border,
                borderRadius: themeDef.borderRadius
              }}
            >
              <div
                className="grid grid-cols-4 gap-2 border-b px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider"
                style={{
                  backgroundColor: palette.surfaceMuted,
                  borderColor: palette.border,
                  color: palette.textMuted
                }}
              >
                {sample.columns.map((c) => (
                  <span key={c}>{c}</span>
                ))}
              </div>
              <div className="divide-y" style={{ borderColor: palette.border }}>
                {sample.rows.map((row) => (
                  <div
                    key={row[0]}
                    className="grid grid-cols-4 items-center gap-2 px-4 py-2.5 text-xs"
                    style={{ borderColor: palette.border }}
                  >
                    <span className="font-semibold">{row[0]}</span>
                    <span style={{ color: palette.textMuted }}>{row[1]}</span>
                    <span className="font-mono">{row[2]}</span>
                    <span>
                      <span
                        className="inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold"
                        style={{
                          backgroundColor: palette.secondary,
                          color: palette.secondaryForeground
                        }}
                      >
                        {row[3]}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Semantic Alert Strip */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div
                className="rounded-lg px-3 py-2 text-xs font-medium"
                style={{ backgroundColor: palette.success, color: palette.successForeground }}
              >
                Success State · Stock &amp; GST Synced
              </div>
              <div
                className="rounded-lg px-3 py-2 text-xs font-medium"
                style={{ backgroundColor: palette.warning, color: palette.warningForeground }}
              >
                Warning State · Payment / Expiry Due
              </div>
              <div
                className="rounded-lg px-3 py-2 text-xs font-medium"
                style={{ backgroundColor: palette.error, color: palette.errorForeground }}
              >
                Error State · Stock Block / Invalid
              </div>
            </div>
          </div>

          <div
            className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs"
            style={{ borderColor: palette.border, color: palette.textMuted }}
          >
            <span>
              <strong style={{ color: palette.text }}>{sample.alertTitle}:</strong> {sample.alertBody}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function DesignPrototypePage() {
  const { theme, setTheme, previewOverrideId, setPreviewOverrideId } = useTheme();
  const [selectedId, setSelectedId] = useState<ThemeId>(previewOverrideId ?? "TEXTILE");
  const [previewMode, setPreviewMode] = useState<"light" | "dark">(theme);

  const selectedTheme = INDUSTRY_THEMES[selectedId];
  const activePalette = previewMode === "dark" ? selectedTheme.dark : selectedTheme.light;

  const swatchEntries: Array<[string, string]> = [
    ["Primary", activePalette.primary],
    ["Secondary", activePalette.secondary],
    ["Accent", activePalette.accent],
    ["Background", activePalette.background],
    ["Surface", activePalette.surface],
    ["Border", activePalette.border],
    ["Text", activePalette.text],
    ["Success", activePalette.success],
    ["Warning", activePalette.warning],
    ["Error", activePalette.error]
  ];

  const handleApplyGlobal = (id: ThemeId) => {
    setPreviewOverrideId(id);
    setTheme(previewMode);
    toast.success(`Applied "${INDUSTRY_THEMES[id].name}" (${previewMode} mode) across Upayog`);
  };

  const handleClearOverride = () => {
    setPreviewOverrideId(null);
    toast.info("Restored automatic business-type theme switching");
  };

  return (
    <div className="space-y-8">
      {/* Header & Global Preview Controls */}
      <div className="flex flex-col gap-4 rounded-2xl border bg-card p-6 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 rounded-full border bg-muted px-3 py-1 text-xs font-medium">
            <Palette className="h-3.5 w-3.5 text-primary" />
            Upayog Design System Prototype · 11 Signature Industry Identities
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Bespoke Material Colour Systems per Business Type
          </h1>
          <p className="max-w-3xl text-sm text-muted-foreground">
            Every business vertical has its own configurable light &amp; dark design token set inspired
            by real-world materials, architecture, and retail spaces—verified mathematically for WCAG AA
            contrast (≥ 4.5:1) with zero generic purple/blue SaaS templates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setPreviewMode((m) => (m === "light" ? "dark" : "light"))}
            className="gap-1.5"
          >
            {previewMode === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            Preview: {previewMode === "light" ? "Light" : "Dark"}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => handleApplyGlobal(selectedId)}
            className="gap-1.5"
          >
            <Eye className="h-4 w-4" />
            Apply to Live App
          </Button>
          {previewOverrideId ? (
            <Button type="button" variant="ghost" size="sm" onClick={handleClearOverride} className="gap-1.5">
              <RotateCcw className="h-4 w-4" />
              Reset Override
            </Button>
          ) : null}
        </div>
      </div>

      {/* Industry Selector Ribbon */}
      <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
        {Object.values(INDUSTRY_THEMES).map((t) => {
          const p = previewMode === "dark" ? t.dark : t.light;
          const active = t.id === selectedId;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedId(t.id)}
              className={cn(
                "flex items-center justify-between rounded-xl border p-3 text-left transition-all",
                active
                  ? "border-primary bg-card ring-2 ring-primary/25 shadow-sm"
                  : "bg-card/70 hover:bg-card"
              )}
            >
              <div className="min-w-0 pr-2">
                <p className="truncate text-sm font-semibold">{t.name}</p>
                <p className="truncate text-[11px] text-muted-foreground">{t.tagline}</p>
              </div>
              <div className="flex shrink-0 -space-x-1">
                <span className="h-5 w-5 rounded-full border" style={{ backgroundColor: p.primary }} />
                <span className="h-5 w-5 rounded-full border" style={{ backgroundColor: p.accent }} />
                <span className="h-5 w-5 rounded-full border" style={{ backgroundColor: p.background }} />
              </div>
            </button>
          );
        })}
      </div>

      {/* Live Purpose-Built Industry Workspace Prototype */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold">
              Live Application Prototype: {selectedTheme.name} ({previewMode} mode)
            </h2>
            <p className="text-xs text-muted-foreground">
              Materials: {selectedTheme.materials.join(" · ")}
            </p>
          </div>
          <Badge variant="outline" className="gap-1 font-mono text-xs">
            <ShieldCheck className="h-3.5 w-3.5" />
            WCAG AA Verified
          </Badge>
        </div>

        <ScopedWorkspacePreview themeDef={selectedTheme} mode={previewMode} />
      </section>

      {/* Token Swatches & Live WCAG Contrast Audit */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Layers className="h-4 w-4 text-primary" />
              Design Token Specification ({selectedTheme.id} · {previewMode})
            </CardTitle>
            <CardDescription>
              Stored declaratively in <code className="font-mono">src/design-system/industryThemes.ts</code>
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {swatchEntries.map(([name, hex]) => (
              <div key={name} className="overflow-hidden rounded-lg border bg-background">
                <div className="h-12 w-full border-b" style={{ backgroundColor: hex }} />
                <div className="p-2">
                  <p className="text-xs font-semibold">{name}</p>
                  <p className="font-mono text-[11px] text-muted-foreground">{hex}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              Live WCAG AA Contrast Matrix
            </CardTitle>
            <CardDescription>Every primary surface &amp; action pair exceeds 4.5:1</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <ContrastRow label="Body Text / Background" fg={activePalette.text} bg={activePalette.background} />
            <ContrastRow label="Body Text / Card Surface" fg={activePalette.text} bg={activePalette.surface} />
            <ContrastRow label="Muted Text / Surface" fg={activePalette.textMuted} bg={activePalette.surface} />
            <ContrastRow label="Primary Button Label" fg={activePalette.primaryForeground} bg={activePalette.primary} />
            <ContrastRow label="Accent Button Label" fg={activePalette.accentForeground} bg={activePalette.accent} />
            <ContrastRow label="Sidebar Navigation Text" fg={activePalette.sidebarText} bg={activePalette.sidebarBg} />
          </CardContent>
        </Card>
      </div>

      {/* All-Industries Signature Comparison Gallery */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold">All 11 Industry Colour Identities — Comparison Gallery</h2>
            <p className="text-xs text-muted-foreground">
              Click any card to load its full interactive workspace prototype above.
            </p>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link to="/onboarding" className="gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              Create Business with Theme
            </Link>
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Object.values(INDUSTRY_THEMES)
            .filter((t) => t.id !== "UPAYOG")
            .map((t) => {
              const p = previewMode === "dark" ? t.dark : t.light;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedId(t.id)}
                  className="overflow-hidden rounded-xl border text-left transition-transform hover:-translate-y-0.5 hover:shadow-md"
                  style={{
                    backgroundColor: p.background,
                    color: p.text,
                    borderColor: p.border
                  }}
                >
                  <div className="flex h-2.5 w-full">
                    <div className="flex-1" style={{ backgroundColor: p.primary }} />
                    <div className="flex-1" style={{ backgroundColor: p.accent }} />
                    <div className="flex-1" style={{ backgroundColor: p.secondary }} />
                    <div className="flex-1" style={{ backgroundColor: p.sidebarBg }} />
                  </div>
                  <div className="space-y-2.5 p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className="flex h-7 w-7 items-center justify-center rounded-md"
                          style={{ backgroundColor: p.primary, color: p.primaryForeground }}
                        >
                          <BusinessCategoryIcon code={t.id} className="h-4 w-4" />
                        </span>
                        <span className="font-bold">{t.name}</span>
                      </div>
                      <span
                        className="rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold"
                        style={{ backgroundColor: p.secondary, color: p.secondaryForeground }}
                      >
                        {t.id}
                      </span>
                    </div>
                    <p className="text-xs font-medium">{t.tagline}</p>
                    <p className="line-clamp-2 text-xs" style={{ color: p.textMuted }}>
                      {t.visualSignature}
                    </p>
                  </div>
                </button>
              );
            })}
        </div>
      </section>
    </div>
  );
}
