import { useEffect, useState } from "react";
import { Building2, CheckCircle2, ChevronDown, ChevronUp, Coins, Gem, Home, Sparkles, Store } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { BusinessCategoryIcon } from "@/components/common/BusinessCategoryIcon";
import { FieldError, FormErrorBanner } from "@/components/common/FormFeedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { extractApiError } from "@/services/apiClient";
import { workspaceService } from "@/services/workspaceService";
import type { BusinessCategoryCode } from "@/types/domain";
import { cn } from "@/utils/cn";
import { parseFormErrorState, type FormErrorState } from "@/utils/formErrors";

interface BusinessTypeDef {
  code: BusinessCategoryCode;
  name: string;
  description: string;
  defaultModules: string[];
  recommendedUnits: string[];
  requiresGstByDefault: boolean;
  dynamicFields: string[];
}

type EnrollDoor = "SHOP" | "JEWELLERY" | "GOLD_LOAN" | "RENTAL";

const HINDI_TYPE_LABELS: Partial<Record<BusinessCategoryCode, string>> = {
  TEXTILE: "कपड़ा और साड़ी दुकान",
  GROCERY: "किराना और राशन",
  HARDWARE: "हार्डवेयर दुकान",
  ELECTRICAL: "बिजली और इलेक्ट्रॉनिक्स",
  MOBILE: "मोबाइल और रिचार्ज",
  MEDICAL: "मेडिकल और दवाई",
  JEWELLERY: "ज्वेलरी (सोना-चांदी)",
  WHOLESALE: "थोक व्यापारी (होलसेल)",
  GOLD_LOAN: "गोल्ड लोन व्यवसाय",
  RENTAL: "मकान, दुकान व वाहन किराया",
  OTHER: "अन्य व्यापार"
};

export function OnboardingPage() {
  const { user, organizations, refreshWorkspace, switchBusiness } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [selectedOrgId, setSelectedOrgId] = useState<string>(organizations[0]?.id ?? "");
  const [newOrgName, setNewOrgName] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [businessTypes, setBusinessTypes] = useState<BusinessTypeDef[]>([]);
  const [enrollDoor, setEnrollDoor] = useState<EnrollDoor>("SHOP");
  const [selectedType, setSelectedType] = useState<BusinessCategoryCode>("TEXTILE");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<FormErrorState | null>(null);

  const [bizForm, setBizForm] = useState({
    name: "",
    gstin: "",
    pan: "",
    email: user?.email ?? "",
    mobile: user?.mobile ?? "",
    address: "",
    city: "",
    state: "Maharashtra",
    pincode: "400001",
    invoicePrefix: "TEX",
    gstEnabled: true,
    allowNegativeStock: false
  });

  useEffect(() => {
    workspaceService
      .listBusinessTypes()
      .then((types) => setBusinessTypes(types))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedOrgId && organizations[0]?.id) {
      setSelectedOrgId(organizations[0].id);
    }
  }, [organizations, selectedOrgId]);

  useEffect(() => {
    setBizForm((prev) => ({
      ...prev,
      email: prev.email || user?.email || "",
      mobile: prev.mobile || user?.mobile || ""
    }));
  }, [user]);

  const activeCategoryDef = businessTypes.find((tDef) => tDef.code === selectedType);

  const handleSelectType = (code: BusinessCategoryCode) => {
    setSelectedType(code);
    const def = businessTypes.find((tDef) => tDef.code === code);
    if (def) {
      setBizForm((prev) => ({
        ...prev,
        gstEnabled: def.requiresGstByDefault,
        invoicePrefix: code.slice(0, 3)
      }));
    }
  };

  const handleSelectDoor = (door: EnrollDoor) => {
    setEnrollDoor(door);
    if (door === "RENTAL") {
      handleSelectType("RENTAL");
    } else if (door === "GOLD_LOAN") {
      handleSelectType("GOLD_LOAN");
    } else if (door === "JEWELLERY") {
      handleSelectType("JEWELLERY");
    } else if (["RENTAL", "GOLD_LOAN", "JEWELLERY"].includes(selectedType)) {
      handleSelectType("TEXTILE");
    }
  };

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrgName.trim()) return;
    setBusy(true);
    try {
      const org = await workspaceService.createOrganization({ name: newOrgName });
      await refreshWorkspace();
      setSelectedOrgId(org.id);
      setNewOrgName("");
      toast.success(t(`Group "${org.name}" ready`, `"${org.name}" तैयार है`));
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (bizForm.name.trim().length < 2) {
      errs.name = t("Enter business or shop name (min 2 letters)", "दुकान या व्यापार का नाम लिखें");
    }
    if (bizForm.city.trim().length < 2) {
      errs.city = t("Enter city or town name", "शहर या कस्बे का नाम लिखें");
    }
    if (!/^[0-9+\-\s]{10,15}$/.test(bizForm.mobile.trim())) {
      errs.mobile = t("Enter a valid 10-digit mobile number", "सही 10 अंकों का मोबाइल नंबर लिखें");
    }
    if (bizForm.gstin.trim() && !/^[0-9A-Z]{15}$/i.test(bizForm.gstin.trim())) {
      errs.gstin = t("GSTIN must be 15 characters (or leave empty)", "GSTIN 15 अक्षरों का होना चाहिए");
    }
    if (Object.keys(errs).length > 0) {
      setFormError({
        summary: Object.values(errs).join(" • "),
        details: Object.entries(errs).map(([field, message]) => ({ field, message })),
        fieldErrors: errs
      });
      return;
    }

    setFormError(null);
    setBusy(true);
    try {
      let orgId = selectedOrgId || organizations[0]?.id || "";
      if (!orgId) {
        const defaultOrgName = `${user?.fullName?.split(" ")[0] ?? "My"} Business Group`;
        const org = await workspaceService.createOrganization({ name: defaultOrgName });
        orgId = org.id;
        setSelectedOrgId(orgId);
      }

      const safeCity = bizForm.city.trim() || "Mumbai";
      const safeAddress = bizForm.address.trim() || `${safeCity} Main Market`;
      const safeEmail = bizForm.email.trim() || user?.email || "owner@upayog.in";
      const safeMobile = bizForm.mobile.trim() || user?.mobile || "9876543210";

      const created = await workspaceService.createBusiness({
        organizationId: orgId,
        businessType: selectedType,
        ...bizForm,
        city: safeCity,
        address: safeAddress,
        email: safeEmail,
        mobile: safeMobile
      });
      await refreshWorkspace();
      await switchBusiness(created.business.id);
      toast.success(
        t(`"${created.business.name}" is ready!`, `"${created.business.name}" शुरू हो गया!`)
      );
      navigate("/app");
    } catch (err) {
      const parsed = parseFormErrorState(err);
      setFormError(parsed);
      if (parsed.fieldErrors.gstin || parsed.fieldErrors.pan || parsed.fieldErrors.email || parsed.fieldErrors.pincode) {
        setShowAdvanced(true);
      }
      toast.error(parsed.summary);
    } finally {
      setBusy(false);
    }
  };

  const shopSubTypes = businessTypes.filter(
    (item) => !["RENTAL", "GOLD_LOAN", "JEWELLERY"].includes(item.code)
  );

  const doors: Array<{
    key: EnrollDoor;
    icon: typeof Store;
    en: string;
    hi: string;
    descEn: string;
    descHi: string;
  }> = [
    {
      key: "SHOP",
      icon: Store,
      en: "Shops & Wholesale",
      hi: "दुकान और होलसेल",
      descEn: "Cloth, Kirana, Hardware, Medical, Mobile — shows ONLY shop tools",
      descHi: "कपड़ा, किराना, मेडिकल व अन्य दुकान — केवल दुकान के बटन दिखेंगे"
    },
    {
      key: "RENTAL",
      icon: Home,
      en: "House, Shop & Vehicle Rent",
      hi: "मकान, दुकान व वाहन किराया",
      descEn: "Properties, equipment & tenants — shows ONLY rental features",
      descHi: "मकान, वाहन और किरायेदार — केवल किराये के बटन दिखेंगे"
    },
    {
      key: "GOLD_LOAN",
      icon: Coins,
      en: "Gold Loan Business",
      hi: "गोल्ड लोन व्यवसाय",
      descEn: "Pledged gold, interest & KYC — shows ONLY gold loan tools",
      descHi: "गिरवी सोना और मासिक ब्याज — केवल लोन के बटन दिखेंगे"
    },
    {
      key: "JEWELLERY",
      icon: Gem,
      en: "Jewellery Showroom",
      hi: "ज्वेलरी (सोना-चांदी)",
      descEn: "Gold weights, daily rates & catalogues — jewellery tools only",
      descHi: "वजन, आज का भाव व कैटलॉग — केवल ज्वेलरी के बटन दिखेंगे"
    }
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6 py-2 pb-10">
      <div className="space-y-1">
        <Badge variant="secondary" className="rounded-full px-3 py-1 gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          {t("Simple Account Enrollment", "आसान खाता सेटअप")}
        </Badge>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {t(
            `Namaste ${user?.fullName?.split(" ")[0] ?? "Friend"}! What work do you want to manage?`,
            `नमस्ते ${user?.fullName?.split(" ")[0] ?? "जी"}! आप कौन सा काम जोड़ना चाहते हैं?`
          )}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t(
            "You will ONLY see the tools needed for the type you enroll in here.",
            "आप जो चुनेंगे, ऐप में केवल उसी काम के आसान बटन दिखेंगे — कोई फालतू चीज़ नहीं।"
          )}
        </p>
      </div>

      {/* Step 1: 4 Clear Main Enrollment Doors */}
      <Card className="rounded-3xl border shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">
            {t("1. Pick Your Business Category", "1. अपना कार्य चुनें")}
          </CardTitle>
          <CardDescription>
            {t(
              "Rentals see Rental tools only. Shops see Shop tools only. Gold Loans see Gold Loan tools only.",
              "किराया चुनने पर केवल किराया, दुकान चुनने पर केवल दुकान, और लोन चुनने पर केवल लोन दिखेगा।"
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            {doors.map((d) => {
              const Icon = d.icon;
              const active = enrollDoor === d.key;
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => handleSelectDoor(d.key)}
                  className={cn(
                    "flex items-start gap-3.5 rounded-2xl border p-4 text-left transition-all",
                    active
                      ? "border-primary bg-primary/8 ring-2 ring-primary/25"
                      : "hover:border-primary/40 hover:bg-muted/40"
                  )}
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold">{t(d.en, d.hi)}</p>
                      {active ? <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" /> : null}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {t(d.descEn, d.descHi)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {enrollDoor === "SHOP" && shopSubTypes.length > 0 ? (
            <div className="space-y-2.5 border-t pt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t("Pick Which Kind of Shop", "आपकी किस तरह की दुकान है?")}
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {shopSubTypes.map((type) => {
                  const active = selectedType === type.code;
                  return (
                    <button
                      key={type.code}
                      type="button"
                      onClick={() => handleSelectType(type.code)}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-2xl border p-3 text-left transition-all",
                        active
                          ? "border-primary bg-primary/8 ring-2 ring-primary/20"
                          : "hover:border-primary/40 hover:bg-muted/40"
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                          <BusinessCategoryIcon code={type.code} className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold">{type.name}</p>
                          <p className="truncate text-[10px] text-muted-foreground">
                            {HINDI_TYPE_LABELS[type.code] ?? type.name}
                          </p>
                        </div>
                      </div>
                      {active ? <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" /> : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Step 2: Simple Essential Details */}
      <Card className="rounded-3xl border shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">
            {t("2. Name, City & Phone", "2. नाम, शहर और मोबाइल नंबर")}
          </CardTitle>
          <CardDescription>
            {t(
              "Just enter these 3 simple details to launch immediately.",
              "तुरंत शुरू करने के लिए बस नाम, शहर और नंबर लिखें।"
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateBusiness} noValidate className="space-y-5">
            <FormErrorBanner
              error={formError}
              titleEn="Please check your business details"
              titleHi="कृपया व्यापार की जानकारी जांचें"
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-sm font-semibold">
                  {selectedType === "RENTAL"
                    ? t("Rental Portfolio / House Name *", "मकान / प्रॉपर्टी किराया का नाम *")
                    : selectedType === "GOLD_LOAN"
                      ? t("Gold Loan Business Name *", "गोल्ड लोन व्यापार का नाम *")
                      : t("Shop Name *", "दुकान का नाम *")}
                </Label>
                <Input
                  aria-invalid={Boolean(formError?.fieldErrors.name)}
                  className={`h-12 rounded-xl text-base ${formError?.fieldErrors.name ? "border-destructive" : ""}`}
                  value={bizForm.name}
                  onChange={(e) => setBizForm({ ...bizForm, name: e.target.value })}
                  placeholder={
                    selectedType === "RENTAL"
                      ? t("e.g., ABC Properties & Rentals", "उदा. शर्मा प्रॉपर्टी व वाहन किराया")
                      : selectedType === "GOLD_LOAN"
                        ? t("e.g., ABC Finance & Gold Loan", "उदा. बालाजी गोल्ड लोन")
                        : `e.g., ABC ${activeCategoryDef?.name.split(" ")[0] ?? "Traders"}`
                  }
                  required
                />
                <FieldError message={formError?.fieldErrors.name} />
              </div>

              <div className="space-y-1.5">
                <Label className="text-sm font-semibold">{t("City / Town *", "शहर / कस्बा *")}</Label>
                <Input
                  aria-invalid={Boolean(formError?.fieldErrors.city)}
                  className={`h-12 rounded-xl text-base ${formError?.fieldErrors.city ? "border-destructive" : ""}`}
                  value={bizForm.city}
                  onChange={(e) => setBizForm({ ...bizForm, city: e.target.value })}
                  placeholder={t("e.g., Surat, Jaipur, Indore", "उदा. सूरत, जयपुर, इंदौर")}
                  required
                />
                <FieldError message={formError?.fieldErrors.city} />
              </div>

              <div className="space-y-1.5">
                <Label className="text-sm font-semibold">{t("Phone Number *", "मोबाइल नंबर *")}</Label>
                <Input
                  aria-invalid={Boolean(formError?.fieldErrors.mobile)}
                  className={`h-12 rounded-xl text-base ${formError?.fieldErrors.mobile ? "border-destructive" : ""}`}
                  value={bizForm.mobile}
                  onChange={(e) => setBizForm({ ...bizForm, mobile: e.target.value })}
                  placeholder="9876543210"
                  required
                />
                <FieldError message={formError?.fieldErrors.mobile} />
              </div>
            </div>

            {/* Collapsible Optional GST, Address & Multi-Org Details */}
            <div className="rounded-2xl border bg-muted/25 p-4">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="flex w-full items-center justify-between text-left text-sm font-semibold"
              >
                <span>
                  {t(
                    "Optional: GST Number, Full Address & Business Group",
                    "वैकल्पिक: GST नंबर, पूरा पता और व्यापार ग्रुप"
                  )}
                </span>
                {showAdvanced ? (
                  <ChevronUp className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                )}
              </button>

              {showAdvanced ? (
                <div className="mt-4 space-y-4 border-t pt-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label>{t("Full Address", "पूरा पता")}</Label>
                      <Input
                        value={bizForm.address}
                        onChange={(e) => setBizForm({ ...bizForm, address: e.target.value })}
                        placeholder={t("Shop No / Building / Road", "दुकान नं / रोड का नाम")}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label>{t("State", "राज्य")}</Label>
                      <Input
                        value={bizForm.state}
                        onChange={(e) => setBizForm({ ...bizForm, state: e.target.value })}
                        placeholder="Maharashtra"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label>{t("PIN Code (6 digits)", "पिन कोड (6 अंक)")}</Label>
                      <Input
                        value={bizForm.pincode}
                        onChange={(e) => setBizForm({ ...bizForm, pincode: e.target.value })}
                        maxLength={6}
                        placeholder="400001"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label>{t("Email", "ईमेल")}</Label>
                      <Input
                        type="email"
                        value={bizForm.email}
                        onChange={(e) => setBizForm({ ...bizForm, email: e.target.value })}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label>{t("Receipt / Bill Prefix", "रसीद नंबर शुरुआत")}</Label>
                      <Input
                        value={bizForm.invoicePrefix}
                        onChange={(e) =>
                          setBizForm({ ...bizForm, invoicePrefix: e.target.value.toUpperCase() })
                        }
                        maxLength={12}
                      />
                    </div>

                    {enrollDoor === "SHOP" || enrollDoor === "JEWELLERY" ? (
                      <>
                        <div className="space-y-1.5">
                          <Label>{t("GSTIN (15-char)", "GSTIN (अगर हो तो)")}</Label>
                          <Input
                            value={bizForm.gstin}
                            onChange={(e) =>
                              setBizForm({ ...bizForm, gstin: e.target.value.toUpperCase() })
                            }
                            placeholder="24AAAAA0000A1Z5"
                            aria-invalid={Boolean(formError?.fieldErrors.gstin)}
                          />
                          <FieldError message={formError?.fieldErrors.gstin} />
                        </div>

                        <div className="space-y-1.5">
                          <Label>{t("PAN Number", "पैन नंबर")}</Label>
                          <Input
                            value={bizForm.pan}
                            onChange={(e) =>
                              setBizForm({ ...bizForm, pan: e.target.value.toUpperCase() })
                            }
                            placeholder="ABCDE1234F"
                          />
                        </div>

                        <div className="flex items-center justify-between rounded-xl border bg-background p-3">
                          <div>
                            <p className="text-sm font-medium">{t("GST Billing", "GST बिल चालू रखें")}</p>
                            <p className="text-xs text-muted-foreground">
                              {t("Auto CGST / SGST / IGST", "CGST / SGST अपने आप जुड़े")}
                            </p>
                          </div>
                          <Switch
                            checked={bizForm.gstEnabled}
                            onCheckedChange={(val) => setBizForm({ ...bizForm, gstEnabled: val })}
                          />
                        </div>

                        <div className="flex items-center justify-between rounded-xl border bg-background p-3">
                          <div>
                            <p className="text-sm font-medium">
                              {t("Allow Selling Out-of-Stock", "स्टॉक न होने पर भी बेचें")}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {t("Keep off to block mistakes", "गलती रोकने के लिए बंद रखें")}
                            </p>
                          </div>
                          <Switch
                            checked={bizForm.allowNegativeStock}
                            onCheckedChange={(val) =>
                              setBizForm({ ...bizForm, allowNegativeStock: val })
                            }
                          />
                        </div>
                      </>
                    ) : null}
                  </div>

                  {organizations.length > 0 ? (
                    <div className="space-y-2 border-t pt-3">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                        <Building2 className="h-3.5 w-3.5" />
                        {t("Business Group (Organization)", "व्यवसाय ग्रुप चुनें")}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {organizations.map((org) => (
                          <Button
                            key={org.id}
                            type="button"
                            size="sm"
                            variant={selectedOrgId === org.id ? "default" : "outline"}
                            onClick={() => setSelectedOrgId(org.id)}
                          >
                            {org.name}
                          </Button>
                        ))}
                      </div>
                      <div className="flex gap-2 pt-1">
                        <Input
                          value={newOrgName}
                          onChange={(e) => setNewOrgName(e.target.value)}
                          placeholder={t("New group name (optional)", "नया ग्रुप नाम")}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          disabled={busy || !newOrgName.trim()}
                          onClick={(e) => void handleCreateOrg(e)}
                        >
                          {t("Add Group", "जोड़ें")}
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                className="h-12 rounded-2xl px-6"
                onClick={() => navigate("/app")}
              >
                {t("Cancel", "रद्द करें")}
              </Button>
              <Button
                type="submit"
                className="h-12 rounded-2xl px-8 text-base font-semibold"
                disabled={busy}
              >
                {busy
                  ? t("Setting up...", "तैयार हो रहा है...")
                  : t("Open My Account", "खाता शुरू करें")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
