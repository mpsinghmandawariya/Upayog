import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Building2,
  ChevronDown,
  ChevronUp,
  Coins,
  Download,
  IndianRupee,
  Plus,
  QrCode,
  Receipt,
  UserCheck,
  Users
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { toast } from "sonner";
import { EmptyState } from "@/components/common/EmptyState";
import { UpiPaymentQrCard } from "@/components/common/UpiPaymentQrCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { extractApiError } from "@/services/apiClient";
import { downloadAuthenticatedFile } from "@/services/commerceService";
import { industryService } from "@/services/industryService";
import { workspaceService } from "@/services/workspaceService";
import { canAccessFeature, getBusinessLane } from "@/utils/accessControl";
import { formatPaiseToInr } from "@/utils/formatters";
import { getOdooAppCatalog } from "@/utils/odooNavigation";

interface SmartButtonItem {
  to: string;
  labelEn: string;
  labelHi: string;
  value: string;
  icon: typeof Receipt;
  accentClass: string;
}

export function DashboardPage() {
  const { activeBusinessId, activeBusinessDetails } = useAuth();
  const { t } = useLanguage();
  const [range, setRange] = useState("month");
  const [loading, setLoading] = useState(false);
  const [showCharts, setShowCharts] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [checkingIn, setCheckingIn] = useState(false);
  const [checkedInToday, setCheckedInToday] = useState(false);

  const [analytics, setAnalytics] = useState<{
    kpis: Record<string, number>;
    charts: {
      dailySalesTrend: Array<{ date: string; salesPaise: number; invoices: number }>;
      paymentMethods: Array<{ mode: string; amountPaise: number; count: number }>;
    };
  } | null>(null);
  const [rentalSummary, setRentalSummary] = useState<Awaited<
    ReturnType<typeof industryService.getRentalSummary>
  > | null>(null);
  const [attendanceSummary, setAttendanceSummary] = useState<{
    present: number;
    totalEmployees: number;
  } | null>(null);

  const lane = getBusinessLane(activeBusinessDetails?.business.businessType);
  const canViewFinancialSummary = Boolean(
    activeBusinessDetails &&
      (activeBusinessDetails.membership.roleCode === "BUSINESS_OWNER" ||
        activeBusinessDetails.membership.permissions.includes("reports:read"))
  );
  const canSeeTeam = canAccessFeature("team", activeBusinessDetails);

  useEffect(() => {
    if (!activeBusinessId) return;
    setLoading(true);
    const analyticsPromise = canViewFinancialSummary
      ? industryService.getDashboardAnalytics(range).then(setAnalytics).catch(() => {})
      : Promise.resolve();
    const rentalPromise =
      lane === "RENTAL"
        ? industryService.getRentalSummary().then(setRentalSummary).catch(() => {})
        : Promise.resolve();
    const attPromise = canSeeTeam
      ? workspaceService
          .getAttendance()
          .then((res) =>
            setAttendanceSummary({
              present: res.summary.present,
              totalEmployees: res.summary.totalEmployees
            })
          )
          .catch(() => {})
      : Promise.resolve();

    Promise.all([analyticsPromise, rentalPromise, attPromise]).finally(() => setLoading(false));
  }, [activeBusinessId, range, lane, canViewFinancialSummary, canSeeTeam]);

  if (!activeBusinessDetails) {
    return (
      <EmptyState
        title={t("No business account selected yet", "अभी कोई व्यवसाय खाता नहीं चुना है")}
        description={t(
          "Choose whether you run a Shop, Jewellery Store, Gold Loan or Rental business in 1 minute.",
          "1 मिनट में अपनी दुकान, ज्वेलरी, गोल्ड लोन या किराया खाता जोड़ें।"
        )}
        action={
          <Button size="lg" className="h-12 rounded-2xl px-6" asChild>
            <Link to="/onboarding" className="gap-2">
              <Plus className="h-4 w-4" />
              {t("Enroll First Business", "पहला व्यवसाय जोड़ें")}
            </Link>
          </Button>
        }
      />
    );
  }

  const kpis = analytics?.kpis ?? {};
  const roleCode = activeBusinessDetails.membership.roleCode;
  const canSeeSales = canAccessFeature("sales", activeBusinessDetails);
  const canSeeInventory = canAccessFeature("inventory", activeBusinessDetails);
  const canSeeAccounting = canAccessFeature("accounting", activeBusinessDetails);
  const canSeePurchases = canAccessFeature("purchases", activeBusinessDetails);
  const canSeeParties = canAccessFeature("parties", activeBusinessDetails);

  const handleSelfCheckIn = async () => {
    setCheckingIn(true);
    try {
      await workspaceService.selfCheckInAttendance();
      setCheckedInToday(true);
      toast.success(t("Marked Present for Today!", "आज की हाज़िरी लग गई!"));
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setCheckingIn(false);
    }
  };

  // Odoo Smart Buttons Strip (Strictly filtered by lane & permissions)
  const smartButtons: SmartButtonItem[] = (() => {
    const items: SmartButtonItem[] = [];

    if (lane === "RENTAL" && canViewFinancialSummary) {
      items.push(
        {
          to: "/app/rental",
          labelEn: "Rent Collected",
          labelHi: "किराया मिला",
          value: formatPaiseToInr(rentalSummary?.totalCollectedPaise ?? kpis.rentalIncomePaise ?? 0),
          icon: IndianRupee,
          accentClass: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40"
        },
        {
          to: "/app/rental",
          labelEn: "Pending Rent",
          labelHi: "बाकी किराया",
          value: formatPaiseToInr(rentalSummary?.totalPendingPaise ?? kpis.rentalPendingPaise ?? 0),
          icon: AlertTriangle,
          accentClass: "text-amber-600 bg-amber-50 dark:bg-amber-950/40"
        },
        {
          to: "/app/rental",
          labelEn: "On Rent",
          labelHi: "किराए पर",
          value: `${rentalSummary?.rentedAssets ?? 0} / ${rentalSummary?.totalAssets ?? kpis.rentalAssetsCount ?? 0}`,
          icon: Building2,
          accentClass: "text-indigo-600 bg-indigo-50 dark:bg-indigo-950/40"
        }
      );
    } else if (lane === "GOLD_LOAN" && canViewFinancialSummary) {
      items.push(
        {
          to: "/app/gold-loans",
          labelEn: "Active Loans",
          labelHi: "चालू लोन राशि",
          value: formatPaiseToInr(kpis.goldLoanOutstandingPaise ?? 0),
          icon: Coins,
          accentClass: "text-purple-600 bg-purple-50 dark:bg-purple-950/40"
        },
        {
          to: "/app/gold-loans",
          labelEn: "Open Accounts",
          labelHi: "चालू खाते",
          value: String(kpis.activeGoldLoansCount ?? 0),
          icon: Users,
          accentClass: "text-amber-600 bg-amber-50 dark:bg-amber-950/40"
        }
      );
    } else if ((lane === "SHOP" || lane === "JEWELLERY") && canViewFinancialSummary) {
      if (canSeeSales) {
        items.push({
          to: "/app/sales",
          labelEn: range === "today" ? "Today's Sale" : "Period Sales",
          labelHi: range === "today" ? "आज की बिक्री" : "कुल बिक्री",
          value: formatPaiseToInr(
            range === "today" ? kpis.todaySalesPaise ?? 0 : kpis.totalSalesPaise ?? 0
          ),
          icon: Receipt,
          accentClass: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40"
        });
      }
      if (canSeeParties) {
        items.push({
          to: "/app/parties",
          labelEn: "Udhar to Collect",
          labelHi: "ग्राहक बकाया",
          value: formatPaiseToInr(kpis.customerOutstandingPaise ?? 0),
          icon: Users,
          accentClass: "text-cyan-600 bg-cyan-50 dark:bg-cyan-950/40"
        });
      }
      if (canSeeInventory) {
        items.push({
          to: "/app/inventory",
          labelEn: "Low Stock",
          labelHi: "कम स्टॉक",
          value: `${kpis.lowStockCount ?? 0} ${t("items", "आइटम")}`,
          icon: AlertTriangle,
          accentClass: "text-amber-600 bg-amber-50 dark:bg-amber-950/40"
        });
      }
    }

    if (canSeeTeam && attendanceSummary) {
      items.push({
        to: "/app/team",
        labelEn: "Staff Present",
        labelHi: "स्टाफ हाज़िर",
        value: `${attendanceSummary.present} / ${attendanceSummary.totalEmployees}`,
        icon: UserCheck,
        accentClass: "text-rose-600 bg-rose-50 dark:bg-rose-950/40"
      });
    }

    return items;
  })();

  // Odoo App Grid Modules (strictly filtered for active Business Type & Role)
  const odooApps = getOdooAppCatalog(activeBusinessDetails).filter(
    (item) => item.feature !== "dashboard"
  );

  const salesChartData = (analytics?.charts.dailySalesTrend ?? []).map((d) => ({
    date: d.date,
    salesInr: Number((d.salesPaise / 100).toFixed(2))
  }));

  const paymentChartData = (analytics?.charts.paymentMethods ?? []).map((p) => ({
    mode: p.mode,
    amountInr: Number((p.amountPaise / 100).toFixed(2))
  }));

  const handleExport = async (format: "csv" | "xlsx" | "pdf") => {
    try {
      await downloadAuthenticatedFile(`/reports/export?format=${format}`, `upayog-sales.${format}`);
      toast.success(
        t(`Downloaded ${format.toUpperCase()} report`, `${format.toUpperCase()} रिपोर्ट डाउनलोड हुई`)
      );
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  return (
    <div className="space-y-5">
      {/* Odoo Control Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3.5 shadow-sm sm:px-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-extrabold tracking-tight sm:text-xl">
              {activeBusinessDetails.business.name}
            </h1>
            <Badge variant="secondary" className="rounded-full text-[11px]">
              {activeBusinessDetails.membership.roleName}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            {activeBusinessDetails.business.city} • {activeBusinessDetails.business.businessType}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setQrOpen(true)}
            className="h-9 rounded-xl border-indigo-300 bg-indigo-50/70 font-semibold text-indigo-800 hover:bg-indigo-100 gap-1.5"
          >
            <QrCode className="h-4 w-4" />
            {t("Counter Pay QR", "पेमेंट QR")}
          </Button>

          {roleCode !== "BUSINESS_OWNER" ? (
            <Button
              type="button"
              variant={checkedInToday ? "secondary" : "outline"}
              size="sm"
              disabled={checkingIn || checkedInToday}
              onClick={() => void handleSelfCheckIn()}
              className="h-9 rounded-xl gap-1.5 font-semibold"
            >
              <UserCheck className="h-4 w-4 text-emerald-600" />
              {checkedInToday
                ? t("Present Today ✓", "हाज़िरी लगी ✓")
                : t("Check In Today", "हाज़िरी लगाएं")}
            </Button>
          ) : null}

          {canViewFinancialSummary ? (
            <Select value={range} onValueChange={setRange}>
              <SelectTrigger className="h-9 w-36 rounded-xl bg-background text-xs font-semibold">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="today">{t("Today", "आज")}</SelectItem>
                <SelectItem value="yesterday">{t("Yesterday", "कल")}</SelectItem>
                <SelectItem value="week">{t("Last 7 Days", "पिछले 7 दिन")}</SelectItem>
                <SelectItem value="month">{t("This Month", "इस महीने")}</SelectItem>
                <SelectItem value="year">{t("This Year", "इस साल")}</SelectItem>
              </SelectContent>
            </Select>
          ) : null}
        </div>
      </div>

      {/* Odoo Smart Buttons Ribbon */}
      {smartButtons.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {smartButtons.map((sb) => {
            const Icon = sb.icon;
            return (
              <Link
                key={sb.labelEn}
                to={sb.to}
                className="group flex items-center justify-between rounded-2xl border bg-card p-3.5 shadow-sm transition-all hover:border-primary/40 hover:shadow"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${sb.accentClass}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    {loading ? (
                      <Skeleton className="h-5 w-20" />
                    ) : (
                      <p className="truncate text-base font-extrabold text-foreground">{sb.value}</p>
                    )}
                    <p className="truncate text-[11px] font-medium text-muted-foreground">
                      {t(sb.labelEn, sb.labelHi)}
                    </p>
                  </div>
                </div>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100" />
              </Link>
            );
          })}
        </div>
      ) : null}

      {/* Signature Odoo Squircle App Launcher Workspace */}
      <div className="rounded-3xl border bg-card p-5 shadow-sm sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold tracking-tight">
              {t("Your Applications", "आपके व्यवसाय के ऐप्स")}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t(
                "Tap any icon below to open that workspace directly.",
                "सीधे काम शुरू करने के लिए किसी भी ऐप आइकन को दबाएं।"
              )}
            </p>
          </div>
          <Badge variant="outline" className="rounded-full text-[11px]">
            {odooApps.length} {t("Modules", "सुविधाएं")}
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
          {odooApps.map((app) => {
            const Icon = app.icon;
            return (
              <Link
                key={app.to}
                to={app.to}
                className="group flex items-start gap-3 rounded-2xl border bg-background p-3.5 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md active:scale-[0.98]"
              >
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-sm transition-transform group-hover:scale-105 ${app.squircleClass}`}
                >
                  <Icon className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-foreground">
                    {t(app.titleEn, app.titleHi)}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                    {t(app.descEn, app.descHi)}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Role & Category-Scoped Ledger / Operational Summary */}
      {(lane === "SHOP" || lane === "JEWELLERY") && canViewFinancialSummary ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {canSeeAccounting ? (
              <Card className="rounded-2xl border bg-card">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">
                    {t("Estimated Profit", "अनुमानित मुनाफा")}
                  </p>
                  <p className="mt-1 text-xl font-bold">
                    {formatPaiseToInr(kpis.ledgerNetProfitPaise ?? 0)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {t("Purchases", "खरीदारी")}: {formatPaiseToInr(kpis.totalPurchasesPaise ?? 0)}
                  </p>
                </CardContent>
              </Card>
            ) : null}

            {canSeeInventory ? (
              <Card className="rounded-2xl border bg-card">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">
                    {t("Stock Value in Shop", "दुकान में माल की कीमत")}
                  </p>
                  <p className="mt-1 text-xl font-bold">
                    {formatPaiseToInr(kpis.inventoryRetailValuePaise ?? 0)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {t("Low stock items", "कम स्टॉक सामान")}: {kpis.lowStockCount ?? 0}
                  </p>
                </CardContent>
              </Card>
            ) : null}

            {canSeePurchases || canSeeAccounting ? (
              <Card className="rounded-2xl border bg-card">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">
                    {t("Supplier Balance to Pay", "सप्लायर को देना बाकी")}
                  </p>
                  <p className="mt-1 text-xl font-bold">
                    {formatPaiseToInr(kpis.supplierOutstandingPaise ?? 0)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {t("Shop expenses", "कुल खर्च")}: {formatPaiseToInr(kpis.totalExpensesPaise ?? 0)}
                  </p>
                </CardContent>
              </Card>
            ) : null}
          </div>

          {canSeeAccounting || canSeeSales ? (
            <Card className="rounded-2xl border bg-card">
              <button
                type="button"
                onClick={() => setShowCharts((v) => !v)}
                className="flex w-full items-center justify-between p-4 text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
                    <BarChart3 className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold">
                      {t("Sales Analytics & Export Reports", "बिक्री चार्ट और रिपोर्ट डाउनलोड")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t(
                        "Daily revenue bar chart, payment modes & PDF/Excel download",
                        "दैनिक ग्राफ और PDF/Excel डाउनलोड"
                      )}
                    </p>
                  </div>
                </div>
                {showCharts ? (
                  <ChevronUp className="h-5 w-5 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-5 w-5 text-muted-foreground" />
                )}
              </button>

              {showCharts ? (
                <div className="space-y-6 border-t p-4 sm:p-5">
                  {canSeeAccounting ? (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void handleExport("pdf")}
                        className="rounded-xl gap-1.5"
                      >
                        <Download className="h-3.5 w-3.5" />
                        PDF
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void handleExport("xlsx")}
                        className="rounded-xl gap-1.5"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Excel
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void handleExport("csv")}
                        className="rounded-xl gap-1.5"
                      >
                        <Download className="h-3.5 w-3.5" />
                        CSV
                      </Button>
                    </div>
                  ) : null}

                  <div className="grid gap-6 lg:grid-cols-2">
                    <Card className="rounded-2xl border">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-semibold">
                          {t("Daily Sales (₹)", "रोज़ की बिक्री (₹)")}
                        </CardTitle>
                        <CardDescription className="text-xs">
                          {t("From your issued bills", "बनाए गए बिलों का जोड़")}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="h-60">
                        {salesChartData.length === 0 ? (
                          <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                            {t("Make your first bill to see daily bars.", "चार्ट देखने के लिए पहला बिल बनाएं।")}
                          </div>
                        ) : (
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={salesChartData}>
                              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                              <YAxis tick={{ fontSize: 11 }} />
                              <Tooltip />
                              <Bar
                                dataKey="salesInr"
                                name="Sales (₹)"
                                fill="hsl(var(--primary))"
                                radius={[6, 6, 0, 0]}
                              />
                            </BarChart>
                          </ResponsiveContainer>
                        )}
                      </CardContent>
                    </Card>

                    <Card className="rounded-2xl border">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-semibold">
                          {t("Money by Payment Type (₹)", "पेमेंट के तरीके (₹)")}
                        </CardTitle>
                        <CardDescription className="text-xs">
                          {t("Cash, UPI, Card & Bank", "नकद, UPI, कार्ड और बैंक")}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="h-60">
                        {paymentChartData.length === 0 ? (
                          <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                            {t("No payments recorded yet.", "अभी कोई पेमेंट दर्ज नहीं है।")}
                          </div>
                        ) : (
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={paymentChartData}>
                              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                              <XAxis dataKey="mode" tick={{ fontSize: 11 }} />
                              <YAxis tick={{ fontSize: 11 }} />
                              <Tooltip />
                              <Bar
                                dataKey="amountInr"
                                name="Amount (₹)"
                                fill="hsl(var(--accent))"
                                radius={[6, 6, 0, 0]}
                              />
                            </BarChart>
                          </ResponsiveContainer>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </div>
              ) : null}
            </Card>
          ) : null}
        </>
      ) : null}

      {/* Quick Counter UPI Payment QR Dialog */}
      <Dialog open={qrOpen} onOpenChange={setQrOpen}>
        <DialogContent className="max-w-sm rounded-3xl p-4 sm:p-5">
          <DialogHeader>
            <DialogTitle>{t("Receive Payment via QR", "QR से पेमेंट लें")}</DialogTitle>
          </DialogHeader>
          <UpiPaymentQrCard
            editableAmount
            note={`${activeBusinessDetails.business.name} Payment`}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
