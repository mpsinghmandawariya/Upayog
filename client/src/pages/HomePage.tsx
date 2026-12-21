import { useState } from "react";
import {
  ArrowRight,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Coins,
  Gem,
  Home,
  MessageCircle,
  Minus,
  Package,
  Plus,
  QrCode,
  Receipt,
  Shirt,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  UserCheck,
  Wrench
} from "lucide-react";
import { Link } from "react-router-dom";
import { UpiPaymentQrCard } from "@/components/common/UpiPaymentQrCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { INDUSTRY_THEMES } from "@/design-system/industryThemes";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";

interface DemoShop {
  id: string;
  name: string;
  typeLabelEn: string;
  typeLabelHi: string;
  themeId: "TEXTILE" | "JEWELLERY" | "RENTAL" | "GOLD_LOAN";
  upiId: string;
  headlineLabelEn: string;
  headlineLabelHi: string;
  headlineValue: string;
  subLeftLabelEn: string;
  subLeftLabelHi: string;
  subLeftValue: string;
  subRightLabelEn: string;
  subRightLabelHi: string;
  subRightValue: string;
  sampleItem: { en: string; hi: string; unitPrice: number };
}

const DEMO_SHOPS: DemoShop[] = [
  {
    id: "textile",
    name: "ABC Textile",
    typeLabelEn: "Cloth & Saree Shop",
    typeLabelHi: "कपड़ा और साड़ी दुकान",
    themeId: "TEXTILE",
    upiId: "abctextile@okicici",
    headlineLabelEn: "Today's Sale",
    headlineLabelHi: "आज की बिक्री",
    headlineValue: "₹24,850",
    subLeftLabelEn: "Bills Made",
    subLeftLabelHi: "कुल बिल",
    subLeftValue: "18",
    subRightLabelEn: "To Collect",
    subRightLabelHi: "उधार बाकी",
    subRightValue: "₹6,200",
    sampleItem: { en: "Silk Saree (1 Pc)", hi: "सिल्क साड़ी", unitPrice: 1250 }
  },
  {
    id: "jewellery",
    name: "ABC Jewellery",
    typeLabelEn: "Gold & Silver Showroom",
    typeLabelHi: "सोना और चांदी दुकान",
    themeId: "JEWELLERY",
    upiId: "abcjewellers@okaxis",
    headlineLabelEn: "Today's 22K Rate",
    headlineLabelHi: "आज 22K भाव",
    headlineValue: "₹7,180 /g",
    subLeftLabelEn: "Ornament Sales",
    subLeftLabelHi: "आज बिक्री",
    subLeftValue: "₹1,42,000",
    subRightLabelEn: "Catalogues Sent",
    subRightLabelHi: "कैटलॉग भेजे",
    subRightValue: "9",
    sampleItem: { en: "22K Gold Ring", hi: "सोने की अंगूठी", unitPrice: 28500 }
  },
  {
    id: "rental",
    name: "ABC Properties",
    typeLabelEn: "Houses, Shops & Vehicles",
    typeLabelHi: "मकान, दुकान व वाहन किराया",
    themeId: "RENTAL",
    upiId: "abcrentals@ybl",
    headlineLabelEn: "Rent Collected",
    headlineLabelHi: "किराया मिला",
    headlineValue: "₹48,500",
    subLeftLabelEn: "Active Tenants",
    subLeftLabelHi: "किरायेदार",
    subLeftValue: "7",
    subRightLabelEn: "Rent Pending",
    subRightLabelHi: "बाकी किराया",
    subRightValue: "₹12,000",
    sampleItem: { en: "Shop #4 Monthly Rent", hi: "दुकान नं 4 किराया", unitPrice: 12000 }
  },
  {
    id: "gold_loan",
    name: "ABC Gold Finance",
    typeLabelEn: "Gold Loans & Interest",
    typeLabelHi: "गोल्ड लोन व ब्याज",
    themeId: "GOLD_LOAN",
    upiId: "abcloans@okhdfcbank",
    headlineLabelEn: "Active Loan Book",
    headlineLabelHi: "चालू लोन राशि",
    headlineValue: "₹3,80,000",
    subLeftLabelEn: "Active Pledges",
    subLeftLabelHi: "चालू खाते",
    subLeftValue: "14",
    subRightLabelEn: "Due This Week",
    subRightLabelHi: "इस हफ्ते ब्याज",
    subRightValue: "₹9,400",
    sampleItem: { en: "Monthly Interest (1.5%)", hi: "मासिक ब्याज", unitPrice: 1500 }
  }
];

type DemoScreenMode = "BILL" | "PHOTOS" | "QR" | "ATTENDANCE";

export function HomePage() {
  const { isAuthenticated } = useAuth();
  const { t } = useLanguage();
  const [demoId, setDemoId] = useState<string>("textile");
  const [previewTab, setPreviewTab] = useState<DemoScreenMode>("BILL");
  const [demoQty, setDemoQty] = useState<number>(2);
  const [demoStaffStatus, setDemoStaffStatus] = useState<{ ramesh: string; pooja: string }>({
    ramesh: "PRESENT",
    pooja: "PRESENT"
  });
  const [highlightedPortal, setHighlightedPortal] = useState<string>("SHOP");

  const activeDemo = DEMO_SHOPS.find((d) => d.id === demoId) ?? DEMO_SHOPS[0];
  const activeTokens = INDUSTRY_THEMES[activeDemo.themeId].light;

  const portalCards = [
    {
      id: "SHOP",
      icon: Shirt,
      strip: "bg-orange-600",
      cardBg: "bg-orange-50/70 border-orange-200 dark:bg-orange-950/20 dark:border-orange-900",
      iconBg: "bg-orange-600 text-white",
      en: "Cloth, Kirana & Retail Shops",
      hi: "कपड़ा, किराना और दुकानें",
      descEn: "Upload item photos, GST/Cash bills, WhatsApp receipts & udhar",
      descHi: "सामान की फोटो, आसान बिल, व्हाट्सऐप रसीद और उधार हिसाब",
      action: () => {
        setDemoId("textile");
        setPreviewTab("PHOTOS");
        setHighlightedPortal("SHOP");
      }
    },
    {
      id: "RENTAL",
      icon: Home,
      strip: "bg-emerald-600",
      cardBg: "bg-emerald-50/70 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-900",
      iconBg: "bg-emerald-600 text-white",
      en: "House, Shop & Vehicle Rent",
      hi: "मकान, दुकान व वाहन किराया",
      descEn: "Add property photos, fixed deposit, due dates & rent QR links",
      descHi: "मकान-गाड़ी फोटो, डिपॉजिट, किराया तारीख व पेमेंट QR",
      action: () => {
        setDemoId("rental");
        setPreviewTab("QR");
        setHighlightedPortal("RENTAL");
      }
    },
    {
      id: "JEWELLERY",
      icon: Gem,
      strip: "bg-rose-700",
      cardBg: "bg-rose-50/70 border-rose-200 dark:bg-rose-950/20 dark:border-rose-900",
      iconBg: "bg-rose-700 text-white",
      en: "Jewellery Showroom",
      hi: "ज्वेलरी (सोना-चांदी)",
      descEn: "Daily 22K/24K rate, gram weight photos & WhatsApp catalogues",
      descHi: "रोज़ का सोना-चांदी भाव, गहने फोटो और व्हाट्सऐप कैटलॉग",
      action: () => {
        setDemoId("jewellery");
        setPreviewTab("PHOTOS");
        setHighlightedPortal("JEWELLERY");
      }
    },
    {
      id: "GOLD_LOAN",
      icon: Coins,
      strip: "bg-purple-700",
      cardBg: "bg-purple-50/70 border-purple-200 dark:bg-purple-950/20 dark:border-purple-900",
      iconBg: "bg-purple-700 text-white",
      en: "Gold Loan Finance",
      hi: "गोल्ड लोन व्यवसाय",
      descEn: "Pledged gold photos, encrypted KYC, interest & release tracking",
      descHi: "गिरवी गहने फोटो, सुरक्षित KYC और मासिक ब्याज हिसाब",
      action: () => {
        setDemoId("gold_loan");
        setPreviewTab("BILL");
        setHighlightedPortal("GOLD_LOAN");
      }
    },
    {
      id: "QR",
      icon: QrCode,
      strip: "bg-indigo-600",
      cardBg: "bg-indigo-50/70 border-indigo-200 dark:bg-indigo-950/20 dark:border-indigo-900",
      iconBg: "bg-indigo-600 text-white",
      en: "Configure UPI & Show Pay QR",
      hi: "UPI ID जोड़ें और QR दिखाएं",
      descEn: "Set your GPay/PhonePe UPI once — auto QR on every bill & rent",
      descHi: "एक बार UPI ID डालें — हर बिल और किराये पर तुरंत QR दिखेगा",
      action: () => {
        setPreviewTab("QR");
        setHighlightedPortal("QR");
      }
    },
    {
      id: "ATTENDANCE",
      icon: UserCheck,
      strip: "bg-teal-600",
      cardBg: "bg-teal-50/70 border-teal-200 dark:bg-teal-950/20 dark:border-teal-900",
      iconBg: "bg-teal-600 text-white",
      en: "Staff Attendance & Roles",
      hi: "कर्मचारी हाज़िरी और रोल",
      descEn: "1-tap daily Present / Half-Day / Absent & role-locked screens",
      descHi: "1-क्लिक में रोज़ की हाज़िरी और हर स्टाफ के लिए अलग स्क्रीन",
      action: () => {
        setPreviewTab("ATTENDANCE");
        setHighlightedPortal("ATTENDANCE");
      }
    }
  ];

  const miniTiles: Array<{
    mode: DemoScreenMode;
    icon: typeof Receipt;
    en: string;
    hi: string;
    colorClass: string;
  }> = [
    {
      mode: "BILL",
      icon: Receipt,
      en: "Live Bill",
      hi: "नया बिल",
      colorClass: "border-emerald-300 bg-emerald-50 text-emerald-800"
    },
    {
      mode: "PHOTOS",
      icon: Camera,
      en: "Item Photos",
      hi: "सामान फोटो",
      colorClass: "border-amber-300 bg-amber-50 text-amber-800"
    },
    {
      mode: "QR",
      icon: QrCode,
      en: "Payment QR",
      hi: "पेमेंट QR",
      colorClass: "border-indigo-300 bg-indigo-50 text-indigo-800"
    },
    {
      mode: "ATTENDANCE",
      icon: UserCheck,
      en: "Attendance",
      hi: "हाज़िरी",
      colorClass: "border-rose-300 bg-rose-50 text-rose-800"
    }
  ];

  const demoTotalPaise = demoQty * activeDemo.sampleItem.unitPrice * 100;

  return (
    <div className="space-y-10 pb-8">
      {/* Interactive Hero + Playable Phone Card */}
      <section className="grid items-center gap-8 rounded-3xl border bg-card p-5 shadow-sm sm:p-8 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700">
              <Sparkles className="mr-1.5 h-3.5 w-3.5" />
              {t("Interactive • Multi-Color • Built for Everyone", "सरल और रंगीन • हर किसी के लिए आसान")}
            </Badge>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:leading-[1.15]">
            {t(
              "Manage Shops, Staff Attendance, Photos, UPI QR & Rent in One App.",
              "दुकान, स्टाफ हाज़िरी, फोटो स्टॉक, UPI QR और किराया — सब एक ऐप में।"
            )}
          </h1>

          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            {t(
              "Try clicking the live mobile screen on the right! Switch between Cloth Shop, Jewellery, Gold Loan & Rentals like Groww, snap product photos, take 1-tap attendance, and collect payments with your live UPI QR.",
              "दाईं ओर फोन स्क्रीन पर क्लिक करके खुद चलाकर देखें! ग्रो (Groww) की तरह एक टैप में खाता बदलें, सामान की फोटो डालें, हाज़िरी लगाएं और तुरंत UPI QR से पैसा लें।"
            )}
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            {isAuthenticated ? (
              <Button size="lg" asChild className="h-12 rounded-2xl px-6 text-base font-semibold">
                <Link to="/app" className="gap-2">
                  {t("Open My App", "मेरा ऐप खोलें")}
                  <ArrowRight className="h-5 w-5" />
                </Link>
              </Button>
            ) : (
              <>
                <Button size="lg" asChild className="h-12 rounded-2xl px-6 text-base font-semibold">
                  <Link to="/register" className="gap-2">
                    {t("Start Free Account", "मुफ्त खाता बनाएं")}
                    <ArrowRight className="h-5 w-5" />
                  </Link>
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  asChild
                  className="h-12 rounded-2xl px-6 text-base font-medium"
                >
                  <Link to="/login">{t("Sign In", "लॉगिन करें")}</Link>
                </Button>
              </>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2 text-xs font-semibold">
            <div className="flex items-center gap-2 rounded-2xl border bg-emerald-50/70 px-3 py-2 text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{t("Live UPI Payment QR", "तुरंत पेमेंट QR")}</span>
            </div>
            <div className="flex items-center gap-2 rounded-2xl border bg-amber-50/70 px-3 py-2 text-amber-800">
              <Camera className="h-4 w-4 shrink-0" />
              <span>{t("Item & Gold Photos", "सामान व सोने की फोटो")}</span>
            </div>
            <div className="flex items-center gap-2 rounded-2xl border bg-rose-50/70 px-3 py-2 text-rose-800">
              <UserCheck className="h-4 w-4 shrink-0" />
              <span>{t("Daily Staff Attendance", "रोज़ कर्मचारी हाज़िरी")}</span>
            </div>
            <div className="flex items-center gap-2 rounded-2xl border bg-indigo-50/70 px-3 py-2 text-indigo-800">
              <MessageCircle className="h-4 w-4 shrink-0" />
              <span>{t("Role-Only Screens", "रोल के अनुसार स्क्रीन")}</span>
            </div>
          </div>
        </div>

        {/* Interactive Playable Phone Card Preview */}
        <div className="lg:col-span-6">
          <div
            className="mx-auto max-w-md rounded-[2rem] border-2 p-4 shadow-xl transition-all duration-300"
            style={{
              backgroundColor: activeTokens.background,
              borderColor: activeTokens.border,
              color: activeTokens.text
            }}
          >
            {/* Top Switcher Bar inside phone */}
            <div className="mb-3 flex items-center justify-between gap-2">
              <div
                className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold shadow-xs"
                style={{
                  backgroundColor: activeTokens.surface,
                  borderColor: activeTokens.border
                }}
              >
                <span
                  className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] text-white"
                  style={{ backgroundColor: activeTokens.primary }}
                >
                  {activeDemo.name.slice(0, 1)}
                </span>
                <span>{activeDemo.name}</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-60" />
              </div>

              <span className="rounded-full bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white">
                {t("Interactive Demo", "चलाकर देखें")}
              </span>
            </div>

            {/* Primary Balance Card */}
            <div
              className="rounded-2xl p-4 text-white shadow-sm transition-colors duration-300"
              style={{ backgroundColor: activeTokens.primary }}
            >
              <p className="text-xs opacity-85">
                {t(activeDemo.headlineLabelEn, activeDemo.headlineLabelHi)}
              </p>
              <p className="mt-0.5 text-2xl font-extrabold tracking-tight">{activeDemo.headlineValue}</p>
              <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-white/20 pt-2 text-xs">
                <div>
                  <span className="opacity-75">
                    {t(activeDemo.subLeftLabelEn, activeDemo.subLeftLabelHi)}
                  </span>
                  <p className="font-bold">{activeDemo.subLeftValue}</p>
                </div>
                <div>
                  <span className="opacity-75">
                    {t(activeDemo.subRightLabelEn, activeDemo.subRightLabelHi)}
                  </span>
                  <p className="font-bold">{activeDemo.subRightValue}</p>
                </div>
              </div>
            </div>

            {/* 4 Colored Interactive Feature Tabs inside Phone (Boss Laundry + ECI Style) */}
            <div className="mt-3 grid grid-cols-4 gap-1.5">
              {miniTiles.map((tile) => {
                const Icon = tile.icon;
                const active = previewTab === tile.mode;
                return (
                  <button
                    key={tile.mode}
                    type="button"
                    onClick={() => setPreviewTab(tile.mode)}
                    className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-1 py-2 text-[10px] font-bold transition-all active:scale-95 ${
                      active ? `${tile.colorClass} ring-2 ring-primary/40 shadow-xs` : "bg-white/80 text-slate-700 hover:bg-white"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="truncate">{t(tile.en, tile.hi)}</span>
                  </button>
                );
              })}
            </div>

            {/* Interactive Stage inside Phone */}
            <div
              className="mt-3 rounded-2xl border p-3"
              style={{
                backgroundColor: activeTokens.surface,
                borderColor: activeTokens.border
              }}
            >
              {previewTab === "BILL" ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold">
                        {t(activeDemo.sampleItem.en, activeDemo.sampleItem.hi)}
                      </p>
                      <p className="text-[11px] opacity-70">₹{activeDemo.sampleItem.unitPrice}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDemoQty((q) => Math.max(1, q - 1))}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border bg-white text-slate-800"
                        aria-label="Minus"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center text-xs font-bold">{demoQty}</span>
                      <button
                        type="button"
                        onClick={() => setDemoQty((q) => q + 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border bg-white text-slate-800"
                        aria-label="Plus"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-3 py-2 text-emerald-900">
                    <span className="text-xs font-semibold">{t("Live Bill Total", "कुल बिल")}</span>
                    <span className="text-sm font-extrabold">
                      ₹{(demoTotalPaise / 100).toLocaleString("en-IN")}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPreviewTab("QR")}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2 text-xs font-bold text-white transition hover:bg-indigo-700"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    {t("Show Customer UPI QR", "ग्राहक को पेमेंट QR दिखाएं")}
                  </button>
                </div>
              ) : null}

              {previewTab === "PHOTOS" ? (
                <div className="grid grid-cols-2 gap-2">
                  {[
                    {
                      icon: Shirt,
                      name: t("Banarasi Saree", "बनारसी साड़ी"),
                      sub: "₹2,400 • 12 pc",
                      bg: "bg-orange-100 text-orange-700"
                    },
                    {
                      icon: Package,
                      name: t("Cotton Kurta", "कॉटन कुर्ता"),
                      sub: "₹850 • 24 pc",
                      bg: "bg-amber-100 text-amber-700"
                    },
                    {
                      icon: Home,
                      name: t("Shop #4 Rent", "दुकान नं 4"),
                      sub: "₹12,000 / mo",
                      bg: "bg-emerald-100 text-emerald-700"
                    },
                    {
                      icon: Gem,
                      name: t("22K Gold Ring", "सोने की अंगूठी"),
                      sub: "₹28,500 • 4.2g",
                      bg: "bg-rose-100 text-rose-700"
                    }
                  ].map((card) => {
                    const CardIcon = card.icon;
                    return (
                      <div key={card.name} className="rounded-xl border bg-white p-2 text-slate-900">
                        <div className={`mb-1.5 flex h-12 items-center justify-center rounded-lg ${card.bg}`}>
                          <CardIcon className="h-6 w-6" />
                        </div>
                        <p className="truncate text-[11px] font-bold">{card.name}</p>
                        <p className="text-[10px] text-slate-500">{card.sub}</p>
                      </div>
                    );
                  })}
                </div>
              ) : null}

              {previewTab === "QR" ? (
                <UpiPaymentQrCard
                  demoUpiId={activeDemo.upiId}
                  demoPayeeName={activeDemo.name}
                  amountPaise={demoTotalPaise}
                  note={`${activeDemo.name} Bill`}
                  compact
                />
              ) : null}

              {previewTab === "ATTENDANCE" ? (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider opacity-70">
                    {t("Today's Staff Roll Call", "आज की हाज़िरी")}
                  </p>
                  {[
                    { key: "ramesh" as const, name: "Ramesh Kumar", role: t("Merchant", "सेल्समैन") },
                    { key: "pooja" as const, name: "Pooja Verma", role: t("Accountant", "अकाउंटेंट") }
                  ].map((st) => {
                    const status = demoStaffStatus[st.key];
                    return (
                      <div
                        key={st.key}
                        className="flex items-center justify-between rounded-xl border bg-white px-2.5 py-2 text-slate-900"
                      >
                        <div>
                          <p className="text-xs font-bold">{st.name}</p>
                          <p className="text-[10px] text-slate-500">{st.role}</p>
                        </div>
                        <div className="flex gap-1">
                          {(["PRESENT", "HALF", "ABSENT"] as const).map((code) => (
                            <button
                              key={code}
                              type="button"
                              onClick={() =>
                                setDemoStaffStatus((prev) => ({ ...prev, [st.key]: code }))
                              }
                              className={`rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                                status === code
                                  ? code === "PRESENT"
                                    ? "bg-emerald-600 text-white"
                                    : code === "HALF"
                                      ? "bg-amber-500 text-white"
                                      : "bg-rose-600 text-white"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {code === "PRESENT" ? "P" : code === "HALF" ? "H" : "A"}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </div>

            {/* Groww Account Switcher Strip */}
            <div className="mt-3 grid grid-cols-2 gap-1.5">
              {DEMO_SHOPS.map((shop) => {
                const selected = shop.id === demoId;
                const shopColor = INDUSTRY_THEMES[shop.themeId].light.primary;
                return (
                  <button
                    key={shop.id}
                    type="button"
                    onClick={() => setDemoId(shop.id)}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-[11px] font-semibold transition-all ${
                      selected
                        ? "border-primary bg-white shadow-xs ring-1 ring-primary/30 text-slate-900"
                        : "bg-white/50 text-slate-700 hover:bg-white"
                    }`}
                  >
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold text-white"
                      style={{ backgroundColor: shopColor }}
                    >
                      {shop.name.slice(0, 1)}
                    </span>
                    <span className="truncate flex-1">{shop.name}</span>
                    {selected ? <Check className="h-3.5 w-3.5 text-primary shrink-0" /> : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ECI & Boss Laundry Style Vibrant Multi-Color Portal Service Cards */}
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
            {t(
              "Tap Any Service Card to Preview — Colour-Coded & Role-Specific",
              "हर काम के लिए अलग रंग का कार्ड — दबाएं और तुरंत देखें"
            )}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t(
              "Inspired by simple Indian portals: clear colours, photo thumbnails, and zero confusion between Shop, Jewellery, Gold Loan & Rental.",
              "सरल रंगों और तस्वीरों के साथ — दुकान, ज्वेलरी, गोल्ड लोन और किराये का काम बिल्कुल अलग-अलग।"
            )}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {portalCards.map((item) => {
            const Icon = item.icon;
            const active = highlightedPortal === item.id;
            return (
              <Card
                key={item.id}
                onClick={item.action}
                className={`cursor-pointer overflow-hidden rounded-3xl border-2 transition-all hover:-translate-y-0.5 hover:shadow-md ${
                  item.cardBg
                } ${active ? "ring-2 ring-primary/35 shadow-md" : ""}`}
              >
                <div className={`h-2 w-full ${item.strip}`} />
                <CardContent className="flex items-start gap-3.5 p-5">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-sm ${item.iconBg}`}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-bold leading-snug text-foreground">
                      {t(item.en, item.hi)}
                    </h3>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {t(item.descEn, item.descHi)}
                    </p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Supported Businesses Strip */}
      <section className="rounded-3xl border bg-card p-5 sm:p-7">
        <p className="mb-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {t("Every Business Welcome", "सभी व्यवसाय एक साथ")}
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {[
            { icon: Shirt, label: t("Textile", "कपड़ा"), cls: "bg-orange-100 text-orange-700" },
            { icon: ShoppingBasket, label: t("Kirana", "किराना"), cls: "bg-lime-100 text-lime-700" },
            { icon: Wrench, label: t("Hardware", "हार्डवेयर"), cls: "bg-amber-100 text-amber-800" },
            { icon: Smartphone, label: t("Mobile", "मोबाइल"), cls: "bg-cyan-100 text-cyan-800" },
            { icon: Gem, label: t("Jewellery", "ज्वेलरी"), cls: "bg-rose-100 text-rose-800" },
            { icon: Building2, label: t("Rentals", "किराया"), cls: "bg-emerald-100 text-emerald-800" }
          ].map((b) => {
            const BIcon = b.icon;
            return (
              <div
                key={b.label}
                className="flex items-center gap-2.5 rounded-2xl border bg-background p-3 text-xs font-bold"
              >
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${b.cls}`}>
                  <BIcon className="h-4 w-4" />
                </span>
                <span>{b.label}</span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
