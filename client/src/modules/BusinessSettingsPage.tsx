import { useState } from "react";
import { Building, Plus, QrCode, Save } from "lucide-react";
import { toast } from "sonner";
import { UpiPaymentQrCard } from "@/components/common/UpiPaymentQrCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { extractApiError } from "@/services/apiClient";
import { workspaceService } from "@/services/workspaceService";
import { getBusinessLane } from "@/utils/accessControl";

export function BusinessSettingsPage() {
  const { activeBusinessDetails, refreshWorkspace } = useAuth();
  const { t } = useLanguage();
  const biz = activeBusinessDetails?.business;
  const config = activeBusinessDetails?.configuration;
  const branches = activeBusinessDetails?.branches ?? [];
  const lane = getBusinessLane(biz?.businessType);
  const isShopOrJewellery = lane === "SHOP" || lane === "JEWELLERY";

  const [form, setForm] = useState({
    name: biz?.name ?? "",
    gstin: biz?.gstin ?? "",
    invoicePrefix: biz?.invoicePrefix ?? "INV",
    upiId: biz?.upiId ?? "",
    upiPayeeName: biz?.upiPayeeName ?? biz?.name ?? "",
    address: biz?.address ?? "",
    city: biz?.city ?? "",
    state: biz?.state ?? "",
    pincode: biz?.pincode ?? ""
  });

  const [gstEnabled, setGstEnabled] = useState(config?.gstEnabled ?? true);
  const [allowNegativeStock, setAllowNegativeStock] = useState(config?.allowNegativeStock ?? false);
  const [branchOpen, setBranchOpen] = useState(false);
  const [branchForm, setBranchForm] = useState({
    name: "",
    code: "",
    mobile: biz?.mobile ?? "",
    address: "",
    city: biz?.city ?? "",
    state: biz?.state ?? "",
    pincode: biz?.pincode ?? ""
  });

  if (!biz) return null;

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await Promise.all([
        workspaceService.updateBusiness(biz.id, form),
        workspaceService.updateBusinessConfig(biz.id, { gstEnabled, allowNegativeStock })
      ]);
      await refreshWorkspace();
      toast.success(t("Settings & UPI ID saved!", "सेटिंग्स और UPI ID सेव हो गई!"));
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await workspaceService.createBranch(branchForm);
      setBranchOpen(false);
      setBranchForm((p) => ({ ...p, name: "", code: "", address: "" }));
      await refreshWorkspace();
      toast.success(t("Branch added!", "नई ब्रांच जुड़ गई!"));
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            {t("Account Settings & Payment QR", "सेटिंग्स और पेमेंट QR")}
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {t(
              "Configure your UPI ID for QR payments, update address/GST, and manage branches.",
              "पेमेंट QR के लिए अपनी UPI ID डालें, पता/GST बदलें और ब्रांच जोड़ें।"
            )}
          </p>
        </div>

        <Button size="sm" variant="outline" onClick={() => setBranchOpen(true)} className="h-10 rounded-full gap-1.5">
          <Plus className="h-4 w-4" />
          {t("Add Branch", "ब्रांच जोड़ें")}
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Live Payment QR Counter Stand */}
        <div className="space-y-4">
          <Card className="rounded-3xl border">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <QrCode className="h-5 w-5 text-indigo-600" />
                {t("Payment UPI & Live QR Stand", "पेमेंट UPI ID और लाइव QR कोड")}
              </CardTitle>
              <CardDescription className="text-xs">
                {t(
                  "Customers & tenants can scan this QR directly on GPay, PhonePe, or Paytm.",
                  "ग्राहक और किरायेदार सीधे GPay, PhonePe या Paytm से स्कैन करके भुगतान करेंगे।"
                )}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <UpiPaymentQrCard editableAmount note={`${biz.name} Counter Pay`} />
            </CardContent>
          </Card>

          <Card className="rounded-3xl border">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Building className="h-4 w-4 text-primary" />
                {t("Branches", "ब्रांच / स्थान")} ({branches.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {branches.map((b) => (
                <div key={b.id ?? b._id} className="flex items-center justify-between rounded-2xl border p-3">
                  <div>
                    <p className="text-sm font-semibold">{b.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {b.code} • {b.city}, {b.state}
                    </p>
                  </div>
                  {b.isPrimary ? <Badge variant="secondary">Primary</Badge> : <Badge variant="outline">Branch</Badge>}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Profile & Config Form */}
        <Card className="rounded-3xl border">
          <CardHeader>
            <CardTitle className="text-base">{t("Business Details", "व्यवसाय विवरण")}</CardTitle>
            <CardDescription>{biz.businessType} • {biz.code}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveSettings} className="space-y-3.5">
              <div className="space-y-1">
                <Label className="font-semibold">{t("Business Name", "व्यवसाय का नाम")}</Label>
                <Input
                  className="h-11 rounded-xl"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="font-semibold">UPI ID ({t("for QR", "QR के लिए")})</Label>
                  <Input
                    className="h-11 rounded-xl"
                    value={form.upiId}
                    onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                    placeholder="9876543210@ybl"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="font-semibold">{t("UPI Payee Name", "UPI पर दिखने वाला नाम")}</Label>
                  <Input
                    className="h-11 rounded-xl"
                    value={form.upiPayeeName}
                    onChange={(e) => setForm({ ...form, upiPayeeName: e.target.value })}
                    placeholder={biz.name}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {isShopOrJewellery ? (
                  <div className="space-y-1">
                    <Label>GSTIN</Label>
                    <Input
                      className="h-11 rounded-xl"
                      value={form.gstin}
                      onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                    />
                  </div>
                ) : null}
                <div className="space-y-1">
                  <Label>{t("Receipt / Bill Prefix", "रसीद शुरुआत")}</Label>
                  <Input
                    className="h-11 rounded-xl"
                    value={form.invoicePrefix}
                    onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value.toUpperCase() })}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label>{t("Address", "पता")}</Label>
                <Input
                  className="h-11 rounded-xl"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="City" />
                <Input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} placeholder="State" />
                <Input value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} placeholder="PIN" />
              </div>

              {isShopOrJewellery ? (
                <>
                  <div className="flex items-center justify-between rounded-2xl border p-3">
                    <span className="text-sm font-medium">{t("GST Billing Enabled", "GST बिल चालू रखें")}</span>
                    <Switch checked={gstEnabled} onCheckedChange={setGstEnabled} />
                  </div>
                  <div className="flex items-center justify-between rounded-2xl border p-3">
                    <span className="text-sm font-medium">{t("Allow Negative Stock", "स्टॉक न होने पर भी बेचें")}</span>
                    <Switch checked={allowNegativeStock} onCheckedChange={setAllowNegativeStock} />
                  </div>
                </>
              ) : null}

              <Button type="submit" className="h-12 w-full rounded-2xl text-base font-bold gap-1.5">
                <Save className="h-4 w-4" />
                {t("Save All Settings", "सेटिंग्स सेव करें")}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Dialog open={branchOpen} onOpenChange={setBranchOpen}>
        <DialogContent className="max-w-md rounded-3xl">
          <DialogHeader><DialogTitle>{t("Add Branch", "नई ब्रांच जोड़ें")}</DialogTitle></DialogHeader>
          <form onSubmit={handleCreateBranch} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>{t("Branch Name *", "ब्रांच नाम *")}</Label>
                <Input value={branchForm.name} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} required />
              </div>
              <div className="space-y-1">
                <Label>{t("Short Code *", "कोड *")}</Label>
                <Input value={branchForm.code} onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value.toUpperCase() })} required />
              </div>
            </div>
            <div className="space-y-1">
              <Label>{t("Address *", "पता *")}</Label>
              <Input value={branchForm.address} onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })} required />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Input value={branchForm.city} onChange={(e) => setBranchForm({ ...branchForm, city: e.target.value })} placeholder="City" required />
              <Input value={branchForm.state} onChange={(e) => setBranchForm({ ...branchForm, state: e.target.value })} placeholder="State" required />
              <Input value={branchForm.pincode} onChange={(e) => setBranchForm({ ...branchForm, pincode: e.target.value })} placeholder="PIN" required />
            </div>
            <div className="space-y-1">
              <Label>{t("Phone *", "मोबाइल *")}</Label>
              <Input value={branchForm.mobile} onChange={(e) => setBranchForm({ ...branchForm, mobile: e.target.value })} required />
            </div>
            <Button type="submit" className="h-11 w-full rounded-2xl">{t("Create Branch", "ब्रांच जोड़ें")}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
