import { useCallback, useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  FileDown,
  IndianRupee,
  Link2,
  MessageCircle,
  Phone,
  Plus,
  QrCode,
  Users,
  XCircle
} from "lucide-react";
import { toast } from "sonner";
import { FieldError, FormErrorBanner } from "@/components/common/FormFeedback";
import { OdooControlPanel } from "@/components/common/OdooControlPanel";
import { PhotoUploadPicker } from "@/components/common/PhotoUploadPicker";
import { UpiPaymentQrCard } from "@/components/common/UpiPaymentQrCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { extractApiError } from "@/services/apiClient";
import { downloadAuthenticatedFile } from "@/services/commerceService";
import { industryService } from "@/services/industryService";
import { resolveAssetUrl } from "@/utils/cdn";
import { formatDate, formatPaiseToInr, parseRupeesToPaise } from "@/utils/formatters";
import { parseFormErrorState, type FormErrorState } from "@/utils/formErrors";

const ASSET_CATEGORIES = [
  { code: "HOUSE", en: "House / Flat", hi: "मकान / फ्लैट" },
  { code: "SHOP", en: "Shop / Showroom", hi: "दुकान" },
  { code: "COMMERCIAL_PROPERTY", en: "Commercial / Office", hi: "ऑफिस / गोदाम" },
  { code: "LAND", en: "Land / Plot", hi: "ज़मीन / प्लॉट" },
  { code: "VEHICLE", en: "Vehicle (Car / Auto / Tempo)", hi: "गाड़ी / वाहन" },
  { code: "MACHINERY", en: "Machinery", hi: "मशीन" },
  { code: "EQUIPMENT", en: "Equipment / Tent / DJ", hi: "सामान / उपकरण" },
  { code: "OTHER", en: "Other", hi: "अन्य" }
];

export function RentalPage() {
  const { activeBusinessId, user } = useAuth();
  const { t } = useLanguage();
  const [assets, setAssets] = useState<Awaited<ReturnType<typeof industryService.listRentalAssets>>>([]);
  const [tenants, setTenants] = useState<Awaited<ReturnType<typeof industryService.listTenants>>>([]);
  const [agreements, setAgreements] = useState<Awaited<ReturnType<typeof industryService.listAgreements>>>([]);
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof industryService.getRentalSummary>> | null>(null);

  const [schedulesAgreementId, setSchedulesAgreementId] = useState<string | null>(null);
  const [schedules, setSchedules] = useState<Awaited<ReturnType<typeof industryService.getAgreementSchedules>>>([]);

  const [assetOpen, setAssetOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [tenantOpen, setTenantOpen] = useState(false);
  const [agreementOpen, setAgreementOpen] = useState(false);
  const [payScheduleId, setPayScheduleId] = useState<string | null>(null);
  const [qrRentTarget, setQrRentTarget] = useState<{ amountPaise: number; note: string } | null>(null);
  const [assetError, setAssetError] = useState<FormErrorState | null>(null);
  const [tenantError, setTenantError] = useState<FormErrorState | null>(null);

  const [assetForm, setAssetForm] = useState({
    name: "",
    category: "HOUSE",
    addressOrLocation: "",
    ownerName: user?.fullName ?? "",
    ownerMobile: user?.mobile ?? "",
    defaultMonthlyRent: "10000",
    defaultSecurityDeposit: "20000",
    photoUrls: [] as string[]
  });

  const [tenantForm, setTenantForm] = useState({
    name: "",
    mobile: "",
    email: "",
    address: "",
    idType: "AADHAAR",
    idNumber: ""
  });

  const [agrForm, setAgrForm] = useState({
    assetId: "",
    tenantId: "",
    rentAmount: "10000",
    securityDeposit: "20000",
    depositPaid: "20000",
    startDate: "2026-01-01",
    endDate: "2026-12-31",
    dueDayOfMonth: "5"
  });

  const [payForm, setPayForm] = useState({ amount: "", paymentMode: "UPI" });

  const loadAll = useCallback(async () => {
    if (!activeBusinessId) return;
    try {
      const [assetList, tenantList, agreementList, summaryData] = await Promise.all([
        industryService.listRentalAssets(),
        industryService.listTenants(),
        industryService.listAgreements(),
        industryService.getRentalSummary()
      ]);
      setAssets(assetList);
      setTenants(tenantList);
      setAgreements(agreementList);
      setSummary(summaryData);
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  }, [activeBusinessId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const loadSchedules = async (agreementId: string) => {
    setSchedulesAgreementId(agreementId);
    try {
      const list = await industryService.getAgreementSchedules(agreementId);
      setSchedules(list);
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const handleAddAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (assetForm.name.trim().length < 2) errs.name = t("Enter property or item name", "प्रॉपर्टी या सामान का नाम लिखें");
    if (assetForm.addressOrLocation.trim().length < 2) errs.addressOrLocation = t("Enter address or vehicle number", "पता या नंबर लिखें");
    if (Number(assetForm.defaultMonthlyRent) <= 0) errs.defaultMonthlyRent = t("Monthly rent must be > 0", "किराया 0 से अधिक रखें");
    if (Object.keys(errs).length > 0) {
      setAssetError({
        summary: Object.values(errs).join(" • "),
        details: Object.entries(errs).map(([field, message]) => ({ field, message })),
        fieldErrors: errs
      });
      return;
    }
    setAssetError(null);
    try {
      await industryService.createRentalAsset({
        ...assetForm,
        ownerName: assetForm.ownerName || user?.fullName || "Owner",
        ownerMobile: assetForm.ownerMobile || user?.mobile || "9876543210",
        defaultMonthlyRentPaise: parseRupeesToPaise(assetForm.defaultMonthlyRent),
        defaultSecurityDepositPaise: parseRupeesToPaise(assetForm.defaultSecurityDeposit || 0)
      });
      setAssetOpen(false);
      setAssetForm((p) => ({ ...p, name: "", addressOrLocation: "", photoUrls: [] }));
      toast.success(t("Property / item added", "प्रॉपर्टी / सामान जुड़ गया"));
      void loadAll();
    } catch (err) {
      const parsed = parseFormErrorState(err);
      setAssetError(parsed);
      toast.error(parsed.summary);
    }
  };

  const handleAddTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (tenantForm.name.trim().length < 2) errs.name = t("Enter tenant full name", "किरायेदार का नाम लिखें");
    if (!/^[0-9+\-\s]{10,15}$/.test(tenantForm.mobile.trim())) {
      errs.mobile = t("Enter valid 10-digit mobile number", "सही 10 अंकों का नंबर लिखें");
    }
    if (Object.keys(errs).length > 0) {
      setTenantError({
        summary: Object.values(errs).join(" • "),
        details: Object.entries(errs).map(([field, message]) => ({ field, message })),
        fieldErrors: errs
      });
      return;
    }
    setTenantError(null);
    try {
      await industryService.createTenant(tenantForm);
      setTenantOpen(false);
      setTenantForm({ name: "", mobile: "", email: "", address: "", idType: "AADHAAR", idNumber: "" });
      toast.success(t("Renter / tenant saved", "किरायेदार जुड़ गया"));
      void loadAll();
    } catch (err) {
      const parsed = parseFormErrorState(err);
      setTenantError(parsed);
      toast.error(parsed.summary);
    }
  };

  const handleSelectAssetForAgr = (assetId: string) => {
    const picked = assets.find((a) => a._id === assetId);
    if (picked) {
      const rentInr = (picked.defaultMonthlyRentPaise / 100).toString();
      const depInr = (picked.defaultSecurityDepositPaise / 100).toString();
      setAgrForm((prev) => ({
        ...prev,
        assetId,
        rentAmount: rentInr,
        securityDeposit: depInr,
        depositPaid: depInr
      }));
    } else {
      setAgrForm((prev) => ({ ...prev, assetId }));
    }
  };

  const handleCreateAgreement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await industryService.createAgreement({
        assetId: agrForm.assetId,
        tenantId: agrForm.tenantId,
        rentAmountPaise: parseRupeesToPaise(agrForm.rentAmount),
        securityDepositPaise: parseRupeesToPaise(agrForm.securityDeposit || 0),
        depositPaidPaise: parseRupeesToPaise(agrForm.depositPaid || 0),
        startDate: agrForm.startDate,
        endDate: agrForm.endDate,
        dueDayOfMonth: Number(agrForm.dueDayOfMonth)
      });
      setAgreementOpen(false);
      toast.success(
        t(`Rent started (${res.schedulesCount} monthly bills created)`, `किराया शुरू (${res.schedulesCount} महीने तैयार)`)
      );
      void loadAll();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const handlePayRent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payScheduleId) return;
    try {
      await industryService.payRent({
        scheduleId: payScheduleId,
        amountPaise: parseRupeesToPaise(payForm.amount),
        paymentMode: payForm.paymentMode
      });
      setPayScheduleId(null);
      setPayForm({ amount: "", paymentMode: "UPI" });
      toast.success(t("Rent payment saved!", "किराया जमा हो गया!"));
      if (schedulesAgreementId) void loadSchedules(schedulesAgreementId);
      void loadAll();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const handleOnlineRentOrder = async (scheduleId: string) => {
    try {
      const res = await industryService.createOnlineRentOrder(scheduleId);
      toast.success(t(`Payment link order ${res.gatewayOrderId} ready`, `ऑनलाइन लिंक ${res.gatewayOrderId} तैयार है`));
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const handleWhatsAppRemind = (tenantName: string | undefined, assetName: string | undefined, rentPaise: number) => {
    const msg = `Namaste ${tenantName ?? ""}, friendly reminder for ${assetName ?? "rent"} amount ${formatPaiseToInr(rentPaise)}. Please pay at your convenience.`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  };

  const handleTerminate = async (id: string) => {
    try {
      await industryService.terminateAgreement(id);
      toast.success(t("Rent closed & item marked free", "किराया बंद हुआ, प्रॉपर्टी अब खाली है"));
      void loadAll();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const q = search.trim().toLowerCase();
  const filteredAgreements = q
    ? agreements.filter(
        (a) =>
          (a.assetId?.name ?? "").toLowerCase().includes(q) ||
          (a.tenantId?.name ?? "").toLowerCase().includes(q) ||
          a.agreementNumber.toLowerCase().includes(q)
      )
    : agreements;
  const filteredAssets = q
    ? assets.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q) ||
          a.addressOrLocation.toLowerCase().includes(q)
      )
    : assets;
  const filteredTenants = q
    ? tenants.filter((tn) => tn.name.toLowerCase().includes(q) || tn.mobile.includes(q))
    : tenants;

  return (
    <div className="space-y-5">
      <OdooControlPanel
        title={t("Rent & Properties", "किराया और प्रॉपर्टी")}
        subtitle={t(
          "Manage houses, shops, vehicles & equipment — photos, deposits, due dates & rent QR.",
          "मकान, दुकान, गाड़ी या मशीन की फोटो, एडवांस व हर महीने का किराया QR।"
        )}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("Search property or tenant...", "प्रॉपर्टी या किरायेदार खोजें...")}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-9 rounded-xl"
              onClick={() => setAssetOpen(true)}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              {t("Add Property/Item", "मकान/सामान")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-9 rounded-xl"
              onClick={() => setTenantOpen(true)}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              {t("Add Renter", "किरायेदार")}
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-9 rounded-xl px-4 font-semibold"
              onClick={() => setAgreementOpen(true)}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              {t("Give on Rent", "किराए पर दें")}
            </Button>
          </div>
        }
      />

      {/* Calm Summary Hero */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="rounded-2xl border">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">{t("Total Items", "कुल प्रॉपर्टी/सामान")}</p>
            <p className="mt-1 text-2xl font-extrabold">{summary?.totalAssets ?? assets.length}</p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">{t("On Rent Now", "किराए पर चल रहे")}</p>
            <p className="mt-1 text-2xl font-extrabold text-primary">{summary?.rentedAssets ?? 0}</p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">{t("Rent Collected", "कुल किराया मिला")}</p>
            <p className="mt-1 text-xl font-extrabold text-emerald-600">
              {formatPaiseToInr(summary?.totalCollectedPaise ?? 0)}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">{t("Rent Pending", "बाकी किराया")}</p>
            <p className="mt-1 text-xl font-extrabold text-amber-600">
              {formatPaiseToInr(summary?.totalPendingPaise ?? 0)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="agreements" className="space-y-4">
        <TabsList className="grid h-11 w-full max-w-md grid-cols-3 rounded-full p-1">
          <TabsTrigger value="agreements" className="rounded-full text-xs font-semibold">
            {t("Active Rent", "चालू किराया")} ({agreements.length})
          </TabsTrigger>
          <TabsTrigger value="assets" className="rounded-full text-xs font-semibold">
            {t("Items", "प्रॉपर्टी")} ({assets.length})
          </TabsTrigger>
          <TabsTrigger value="tenants" className="rounded-full text-xs font-semibold">
            {t("Renters", "किरायेदार")} ({tenants.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="agreements" className="space-y-3">
          {agreements.length === 0 ? (
            <Card className="rounded-2xl border p-8 text-center">
              <Building2 className="mx-auto h-10 w-10 text-muted-foreground" />
              <p className="mt-3 text-base font-bold">
                {t("No active rental agreements", "अभी कोई चालू किराया नहीं है")}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t(
                  "First add a House/Shop/Vehicle and Renter, then tap 'Give on Rent'.",
                  "पहले मकान/वाहन और किरायेदार जोड़ें, फिर 'किराए पर दें' दबाएं।"
                )}
              </p>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {filteredAgreements.map((agr) => (
                <Card key={agr._id} className="rounded-2xl border">
                  <CardContent className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-base font-bold">{agr.assetId?.name ?? "Rental Asset"}</p>
                        <p className="text-xs text-muted-foreground">
                          {t("Renter", "किरायेदार")}: <strong>{agr.tenantId?.name ?? "—"}</strong>
                        </p>
                      </div>
                      <Badge variant={agr.status === "ACTIVE" ? "success" : "secondary"} className="rounded-full">
                        {agr.status}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted/40 p-3 text-xs">
                      <div>
                        <p className="text-muted-foreground">{t("Monthly Rent", "मासिक किराया")}</p>
                        <p className="text-sm font-extrabold text-primary">
                          {formatPaiseToInr(agr.rentAmountPaise)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">{t("Deposit", "एडवांस/डिपॉजिट")}</p>
                        <p className="text-sm font-bold">{formatPaiseToInr(agr.securityDepositPaise)}</p>
                      </div>
                    </div>

                    <p className="text-xs text-muted-foreground">
                      {formatDate(agr.startDate)} → {formatDate(agr.endDate)}
                    </p>

                    <div className="flex flex-wrap gap-2 border-t pt-2.5">
                      <Button
                        type="button"
                        size="sm"
                        className="h-9 flex-1 rounded-xl gap-1.5"
                        onClick={() => void loadSchedules(agr._id)}
                      >
                        <IndianRupee className="h-3.5 w-3.5" />
                        {t("Collect Rent", "किराया लें")}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-9 rounded-xl border-indigo-300 bg-indigo-50/70 text-indigo-800"
                        onClick={() =>
                          setQrRentTarget({
                            amountPaise: agr.rentAmountPaise,
                            note: `Rent ${agr.assetId?.name ?? agr.agreementNumber}`
                          })
                        }
                        aria-label="Show Rent QR"
                      >
                        <QrCode className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-9 rounded-xl"
                        onClick={() =>
                          handleWhatsAppRemind(agr.tenantId?.name, agr.assetId?.name, agr.rentAmountPaise)
                        }
                        aria-label="WhatsApp Reminder"
                      >
                        <MessageCircle className="h-4 w-4 text-emerald-600" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-9 rounded-xl"
                        onClick={() =>
                          void downloadAuthenticatedFile(
                            `/rental/agreements/${agr._id}/pdf`,
                            `${agr.agreementNumber}.pdf`
                          )
                        }
                        aria-label="Download Agreement PDF"
                      >
                        <FileDown className="h-4 w-4" />
                      </Button>
                      {agr.status === "ACTIVE" ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-9 rounded-xl text-destructive"
                          onClick={() => void handleTerminate(agr._id)}
                          aria-label="End Agreement"
                        >
                          <XCircle className="h-4 w-4" />
                        </Button>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="assets" className="space-y-3">
          {assets.length === 0 ? (
            <Card className="rounded-2xl border p-8 text-center">
              <Building2 className="mx-auto h-10 w-10 text-muted-foreground" />
              <Button className="mt-4 h-11 rounded-2xl px-6" onClick={() => setAssetOpen(true)}>
                <Plus className="mr-1.5 h-4 w-4" />
                {t("Add First House / Shop / Vehicle", "पहला मकान / दुकान / गाड़ी जोड़ें")}
              </Button>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {filteredAssets.map((asset) => (
                <Card key={asset._id} className="overflow-hidden rounded-3xl border">
                  <CardContent className="flex items-center justify-between gap-3 p-4">
                    <div className="flex min-w-0 items-center gap-3">
                      {asset.photoUrls?.[0] ? (
                        <img
                          src={resolveAssetUrl(asset.photoUrls[0])}
                          alt={asset.name}
                          className="h-14 w-14 shrink-0 rounded-2xl border object-cover"
                        />
                      ) : (
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                          <Building2 className="h-6 w-6" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-base font-bold">{asset.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {asset.category} • {asset.addressOrLocation}
                        </p>
                        <p className="mt-1 text-sm font-bold text-primary">
                          {formatPaiseToInr(asset.defaultMonthlyRentPaise)} / {t("month", "माह")}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant={asset.availabilityStatus === "AVAILABLE" ? "success" : "secondary"}
                      className="rounded-full"
                    >
                      {asset.availabilityStatus === "AVAILABLE"
                        ? t("Free", "खाली")
                        : t("Rented", "किराए पर")}
                    </Badge>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="tenants" className="space-y-3">
          {tenants.length === 0 ? (
            <Card className="rounded-2xl border p-8 text-center">
              <Users className="mx-auto h-10 w-10 text-muted-foreground" />
              <Button className="mt-4 h-11 rounded-2xl px-6" onClick={() => setTenantOpen(true)}>
                <Plus className="mr-1.5 h-4 w-4" />
                {t("Add First Renter", "पहला किरायेदार जोड़ें")}
              </Button>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {filteredTenants.map((tenant) => (
                <Card key={tenant._id} className="rounded-2xl border">
                  <CardContent className="flex items-center justify-between p-4">
                    <div>
                      <p className="text-base font-bold">{tenant.name}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Phone className="h-3.5 w-3.5" />
                        {tenant.mobile}
                      </p>
                    </div>
                    <Badge variant="outline" className="rounded-full">
                      {tenant.idNumberMasked ?? t("Saved", "सेव")}
                    </Badge>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Rent Schedules Drawer */}
      <Dialog open={schedulesAgreementId !== null} onOpenChange={(o) => !o && setSchedulesAgreementId(null)}>
        <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto rounded-3xl">
          <DialogHeader>
            <DialogTitle>{t("Monthly Rent Months & Receipts", "हर महीने का किराया हिसाब")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2.5">
            {schedules.map((sched) => {
              const due = sched.rentAmountPaise + sched.lateFeePaise - sched.paidPaise;
              return (
                <div
                  key={sched._id}
                  className="flex flex-col justify-between gap-2 rounded-2xl border p-3.5 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-sm font-bold">{sched.periodLabel}</p>
                    <p className="text-xs text-muted-foreground">
                      {t("Due Date", "तारीख")}: {formatDate(sched.dueDate)} •{" "}
                      {formatPaiseToInr(sched.rentAmountPaise)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={sched.status === "PAID" ? "success" : "warning"}>
                      {sched.status === "PAID" ? t("Paid", "जमा") : `${t("Due", "बाकी")} ${formatPaiseToInr(due)}`}
                    </Badge>
                    {sched.status !== "PAID" ? (
                      <>
                        <Button
                          size="sm"
                          className="h-9 rounded-xl"
                          onClick={() => {
                            setPayScheduleId(sched._id);
                            setPayForm({ amount: (due / 100).toFixed(2), paymentMode: "UPI" });
                          }}
                        >
                          {t("Mark Paid", "जमा करें")}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-9 rounded-xl border-indigo-300 text-indigo-700 gap-1"
                          onClick={() =>
                            setQrRentTarget({
                              amountPaise: due,
                              note: `Rent ${sched.periodLabel}`
                            })
                          }
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          QR
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-9 rounded-xl gap-1"
                          onClick={() => void handleOnlineRentOrder(sched._id)}
                        >
                          <Link2 className="h-3.5 w-3.5" />
                          {t("Pay Link", "लिंक")}
                        </Button>
                      </>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Asset Dialog */}
      <Dialog open={assetOpen} onOpenChange={setAssetOpen}>
        <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto rounded-3xl">
          <DialogHeader>
            <DialogTitle>{t("Add House, Shop, Vehicle or Item", "मकान, दुकान या गाड़ी जोड़ें")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddAsset} noValidate className="space-y-4">
            <FormErrorBanner error={assetError} titleEn="Could not save rental property" titleHi="प्रॉपर्टी सेव नहीं हो सकी" />
            <div className="space-y-1.5">
              <Label className="font-semibold">{t("What are you renting? *", "किस प्रकार की चीज़ है? *")}</Label>
              <Select
                value={assetForm.category}
                onValueChange={(v) => setAssetForm({ ...assetForm, category: v })}
              >
                <SelectTrigger className="h-11 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ASSET_CATEGORIES.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      {t(c.en, c.hi)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="font-semibold">{t("Property / Item Name *", "नाम या पहचान *")}</Label>
              <Input
                aria-invalid={Boolean(assetError?.fieldErrors.name)}
                className={`h-11 rounded-xl ${assetError?.fieldErrors.name ? "border-destructive" : ""}`}
                value={assetForm.name}
                onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })}
                placeholder={t("e.g., Shop No. 4 / 2BHK Flat / Tractor", "उदा. दुकान नं 4 / 2BHK फ्लैट / ट्रैक्टर")}
                required
              />
              <FieldError message={assetError?.fieldErrors.name} />
            </div>
            <div className="space-y-1.5">
              <Label className="font-semibold">
                {t("Address or Vehicle Number *", "पता या गाड़ी नंबर *")}
              </Label>
              <Input
                aria-invalid={Boolean(assetError?.fieldErrors.addressOrLocation)}
                className={`h-11 rounded-xl ${assetError?.fieldErrors.addressOrLocation ? "border-destructive" : ""}`}
                value={assetForm.addressOrLocation}
                onChange={(e) => setAssetForm({ ...assetForm, addressOrLocation: e.target.value })}
                required
              />
              <FieldError message={assetError?.fieldErrors.addressOrLocation} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">{t("Monthly Rent (₹)", "मासिक किराया (₹)")}</Label>
                <Input
                  className="h-11 rounded-xl"
                  value={assetForm.defaultMonthlyRent}
                  onChange={(e) => setAssetForm({ ...assetForm, defaultMonthlyRent: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">{t("Fixed Deposit (₹)", "एडवांस/डिपॉजिट (₹)")}</Label>
                <Input
                  className="h-11 rounded-xl"
                  value={assetForm.defaultSecurityDeposit}
                  onChange={(e) =>
                    setAssetForm({ ...assetForm, defaultSecurityDeposit: e.target.value })
                  }
                />
              </div>
            </div>
            <PhotoUploadPicker
              multiple
              entityType="RENTAL_ASSET"
              value={assetForm.photoUrls}
              onChange={(urls) => setAssetForm({ ...assetForm, photoUrls: urls })}
              labelEn="Property / Vehicle / Item Photos (Optional)"
              labelHi="मकान / गाड़ी / सामान की फोटो (वैकल्पिक)"
            />
            <Button type="submit" className="h-12 w-full rounded-2xl text-base font-bold">
              {t("Save Property / Item", "सेव करें")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Tenant Dialog */}
      <Dialog open={tenantOpen} onOpenChange={setTenantOpen}>
        <DialogContent className="max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle>{t("Add Renter / Tenant", "नया किरायेदार जोड़ें")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddTenant} noValidate className="space-y-4">
            <FormErrorBanner error={tenantError} titleEn="Could not save renter" titleHi="किरायेदार सेव नहीं हुआ" />
            <div className="space-y-1.5">
              <Label className="font-semibold">{t("Person Name *", "किरायेदार का नाम *")}</Label>
              <Input
                aria-invalid={Boolean(tenantError?.fieldErrors.name)}
                className={`h-11 rounded-xl ${tenantError?.fieldErrors.name ? "border-destructive" : ""}`}
                value={tenantForm.name}
                onChange={(e) => setTenantForm({ ...tenantForm, name: e.target.value })}
                required
              />
              <FieldError message={tenantError?.fieldErrors.name} />
            </div>
            <div className="space-y-1.5">
              <Label className="font-semibold">{t("Mobile Number *", "मोबाइल नंबर *")}</Label>
              <Input
                aria-invalid={Boolean(tenantError?.fieldErrors.mobile)}
                className={`h-11 rounded-xl ${tenantError?.fieldErrors.mobile ? "border-destructive" : ""}`}
                value={tenantForm.mobile}
                onChange={(e) => setTenantForm({ ...tenantForm, mobile: e.target.value })}
                required
              />
              <FieldError message={tenantError?.fieldErrors.mobile} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">{t("ID Proof (Aadhaar/PAN)", "आधार / पैन नंबर")}</Label>
                <Input
                  className="h-11 rounded-xl"
                  value={tenantForm.idNumber}
                  onChange={(e) => setTenantForm({ ...tenantForm, idNumber: e.target.value })}
                  placeholder={t("Optional", "वैकल्पिक")}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{t("Home City / Address", "पता (वैकल्पिक)")}</Label>
                <Input
                  className="h-11 rounded-xl"
                  value={tenantForm.address}
                  onChange={(e) => setTenantForm({ ...tenantForm, address: e.target.value })}
                />
              </div>
            </div>
            <Button type="submit" className="h-12 w-full rounded-2xl text-base font-bold">
              {t("Save Renter", "किरायेदार सेव करें")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create Agreement Dialog */}
      <Dialog open={agreementOpen} onOpenChange={setAgreementOpen}>
        <DialogContent className="max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle>{t("Start Rent Agreement", "किराया शुरू करें")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateAgreement} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="font-semibold">{t("Select Property / Item *", "प्रॉपर्टी चुनें *")}</Label>
              <Select value={agrForm.assetId} onValueChange={handleSelectAssetForAgr}>
                <SelectTrigger className="h-11 rounded-xl">
                  <SelectValue placeholder={t("Choose item", "चुनें")} />
                </SelectTrigger>
                <SelectContent>
                  {assets
                    .filter((a) => a.availabilityStatus === "AVAILABLE")
                    .map((a) => (
                      <SelectItem key={a._id} value={a._id}>
                        {a.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="font-semibold">{t("Select Renter *", "किरायेदार चुनें *")}</Label>
              <Select value={agrForm.tenantId} onValueChange={(v) => setAgrForm({ ...agrForm, tenantId: v })}>
                <SelectTrigger className="h-11 rounded-xl">
                  <SelectValue placeholder={t("Choose renter", "चुनें")} />
                </SelectTrigger>
                <SelectContent>
                  {tenants.map((tn) => (
                    <SelectItem key={tn._id} value={tn._id}>
                      {tn.name} ({tn.mobile})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">{t("Monthly Rent (₹)", "मासिक किराया (₹)")}</Label>
                <Input
                  className="h-11 rounded-xl"
                  value={agrForm.rentAmount}
                  onChange={(e) => setAgrForm({ ...agrForm, rentAmount: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">{t("Deposit Received (₹)", "मिला एडवांस (₹)")}</Label>
                <Input
                  className="h-11 rounded-xl"
                  value={agrForm.depositPaid}
                  onChange={(e) =>
                    setAgrForm({
                      ...agrForm,
                      depositPaid: e.target.value,
                      securityDeposit: e.target.value
                    })
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">{t("Start Date", "शुरू तारीख")}</Label>
                <Input
                  type="date"
                  className="h-11 rounded-xl"
                  value={agrForm.startDate}
                  onChange={(e) => setAgrForm({ ...agrForm, startDate: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{t("End Date", "समाप्ति तारीख")}</Label>
                <Input
                  type="date"
                  className="h-11 rounded-xl"
                  value={agrForm.endDate}
                  onChange={(e) => setAgrForm({ ...agrForm, endDate: e.target.value })}
                  required
                />
              </div>
            </div>
            <Button
              type="submit"
              className="h-12 w-full rounded-2xl text-base font-bold"
              disabled={!agrForm.assetId || !agrForm.tenantId}
            >
              {t("Start Rent & Monthly Reminders", "किराया शुरू करें")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Record Rent Payment Dialog */}
      <Dialog open={payScheduleId !== null} onOpenChange={(o) => !o && setPayScheduleId(null)}>
        <DialogContent className="max-w-sm rounded-3xl">
          <DialogHeader>
            <DialogTitle>{t("Receive Rent Payment", "किराया जमा करें")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handlePayRent} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="font-semibold">{t("Amount Received (₹)", "प्राप्त राशि (₹)")}</Label>
              <Input
                className="h-12 rounded-xl text-lg font-bold"
                value={payForm.amount}
                onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              {["UPI", "CASH", "BANK_TRANSFER"].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPayForm({ ...payForm, paymentMode: m })}
                  className={`h-10 rounded-xl border text-xs font-bold ${
                    payForm.paymentMode === m
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-background"
                  }`}
                >
                  {m === "CASH" ? t("Cash", "नकद") : m === "UPI" ? "UPI" : t("Bank", "बैंक")}
                </button>
              ))}
            </div>
            <Button type="submit" className="h-12 w-full rounded-2xl gap-2 text-base font-bold">
              <CheckCircle2 className="h-5 w-5" />
              {t("Save Rent Receipt", "किराया रसीद सेव करें")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Rent Payment UPI QR Dialog */}
      <Dialog open={qrRentTarget !== null} onOpenChange={(o) => !o && setQrRentTarget(null)}>
        <DialogContent className="max-w-sm rounded-3xl p-4 sm:p-5">
          <DialogHeader>
            <DialogTitle>{t("Scan QR to Pay Rent", "किराया भरने के लिए QR")}</DialogTitle>
          </DialogHeader>
          {qrRentTarget ? (
            <UpiPaymentQrCard amountPaise={qrRentTarget.amountPaise} note={qrRentTarget.note} />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
