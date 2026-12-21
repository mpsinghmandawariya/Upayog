import { useEffect, useState } from "react";
import { Check, ExternalLink, Pencil, QrCode, Smartphone } from "lucide-react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { extractApiError } from "@/services/apiClient";
import { workspaceService } from "@/services/workspaceService";
import { formatPaiseToInr } from "@/utils/formatters";

interface UpiPaymentQrCardProps {
  amountPaise?: number;
  note?: string;
  editableAmount?: boolean;
  demoUpiId?: string;
  demoPayeeName?: string;
  compact?: boolean;
}

export function UpiPaymentQrCard({
  amountPaise = 0,
  note = "Upayog Payment",
  editableAmount = false,
  demoUpiId,
  demoPayeeName,
  compact = false
}: UpiPaymentQrCardProps) {
  const { activeBusinessDetails, refreshWorkspace } = useAuth();
  const { t } = useLanguage();

  const savedUpiId = demoUpiId ?? activeBusinessDetails?.business.upiId ?? "";
  const savedPayeeName =
    demoPayeeName ??
    activeBusinessDetails?.business.upiPayeeName ??
    activeBusinessDetails?.business.name ??
    "Upayog Merchant";

  const [editing, setEditing] = useState(!savedUpiId);
  const [upiInput, setUpiInput] = useState(savedUpiId);
  const [payeeInput, setPayeeInput] = useState(savedPayeeName);
  const [customRupees, setCustomRupees] = useState(
    amountPaise > 0 ? (amountPaise / 100).toFixed(2) : ""
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setUpiInput(savedUpiId);
    setPayeeInput(savedPayeeName);
    setEditing(!savedUpiId);
  }, [savedUpiId, savedPayeeName]);

  useEffect(() => {
    if (!editableAmount) {
      setCustomRupees(amountPaise > 0 ? (amountPaise / 100).toFixed(2) : "");
    }
  }, [amountPaise, editableAmount]);

  const activeRupees = Number(customRupees || 0);
  const effectivePaise = editableAmount ? Math.round(activeRupees * 100) : amountPaise;

  const upiUri = savedUpiId
    ? `upi://pay?pa=${encodeURIComponent(savedUpiId)}&pn=${encodeURIComponent(savedPayeeName)}${
        effectivePaise > 0 ? `&am=${(effectivePaise / 100).toFixed(2)}` : ""
      }&cu=INR&tn=${encodeURIComponent(note)}`
    : "";

  useEffect(() => {
    if (!upiUri) {
      setQrDataUrl("");
      return;
    }
    let active = true;
    QRCode.toDataURL(upiUri, {
      width: compact ? 180 : 230,
      margin: 2,
      color: { dark: "#141210", light: "#FFFFFF" }
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [upiUri, compact]);

  const handleSaveUpi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusinessDetails) return;
    setSaving(true);
    try {
      await workspaceService.updateBusiness(activeBusinessDetails.business.id, {
        upiId: upiInput.trim(),
        upiPayeeName: payeeInput.trim() || activeBusinessDetails.business.name
      });
      await refreshWorkspace();
      setEditing(false);
      toast.success(t("UPI ID saved! QR is ready.", "UPI ID सेव हो गई! QR कोड तैयार है।"));
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  if (editing && !demoUpiId) {
    return (
      <Card className="rounded-2xl border-2 border-indigo-500/30 bg-indigo-50/50 dark:bg-indigo-950/20">
        <CardContent className="space-y-3 p-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold">{t("Set Your UPI ID for Payment QR", "QR कोड के लिए अपना UPI ID डालें")}</p>
              <p className="text-xs text-muted-foreground">
                {t("GPay, PhonePe, Paytm or Bank UPI ID", "GPay, PhonePe या Paytm UPI ID लिखें")}
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveUpi} className="space-y-2.5">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">UPI ID *</Label>
              <Input
                className="h-11 rounded-xl bg-background"
                value={upiInput}
                onChange={(e) => setUpiInput(e.target.value)}
                placeholder="9876543210@ybl or shop@okaxis"
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">{t("Name Shown to Customer", "ग्राहक को दिखने वाला नाम")}</Label>
              <Input
                className="h-11 rounded-xl bg-background"
                value={payeeInput}
                onChange={(e) => setPayeeInput(e.target.value)}
                placeholder={activeBusinessDetails?.business.name ?? "Shop Name"}
              />
            </div>
            <div className="flex gap-2">
              {savedUpiId ? (
                <Button type="button" variant="outline" className="h-10 rounded-xl" onClick={() => setEditing(false)}>
                  {t("Cancel", "रद्द")}
                </Button>
              ) : null}
              <Button type="submit" disabled={saving} className="h-10 flex-1 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 gap-1.5">
                <Check className="h-4 w-4" />
                {saving ? t("Saving...", "सेव हो रहा...") : t("Save & Show QR", "सेव करें व QR देखें")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden rounded-3xl border-2 border-indigo-500/25 bg-card shadow-sm">
      <div className="flex items-center justify-between bg-indigo-600 px-4 py-2.5 text-white">
        <div className="flex items-center gap-2 text-xs font-bold">
          <Smartphone className="h-4 w-4" />
          <span>{t("Scan & Pay via UPI", "स्कैन करें और UPI पेमेंट करें")}</span>
        </div>
        {!demoUpiId && activeBusinessDetails ? (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold hover:bg-white/30"
          >
            <Pencil className="h-3 w-3" />
            {t("Change UPI", "बदलें")}
          </button>
        ) : null}
      </div>

      <CardContent className="flex flex-col items-center space-y-3 p-4 text-center">
        {editableAmount ? (
          <div className="w-full max-w-[220px] space-y-1 text-left">
            <Label className="text-[11px] font-semibold text-muted-foreground">
              {t("Enter Amount (₹ Opt.)", "राशि लिखें (₹ वैकल्पिक)")}
            </Label>
            <Input
              className="h-10 rounded-xl text-center text-base font-bold"
              value={customRupees}
              onChange={(e) => setCustomRupees(e.target.value)}
              placeholder="e.g. 500"
            />
          </div>
        ) : null}

        {effectivePaise > 0 ? (
          <Badge className="rounded-full bg-emerald-600 px-3.5 py-1 text-sm font-extrabold text-white">
            {formatPaiseToInr(effectivePaise)}
          </Badge>
        ) : null}

        {qrDataUrl ? (
          <div className="rounded-2xl border bg-white p-2.5 shadow-xs">
            <img
              src={qrDataUrl}
              alt={`UPI Payment QR for ${savedUpiId}`}
              className={compact ? "h-40 w-40" : "h-48 w-48"}
            />
          </div>
        ) : null}

        <div>
          <p className="text-sm font-bold text-foreground">{savedPayeeName}</p>
          <p className="font-mono text-xs text-muted-foreground">{savedUpiId}</p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold text-muted-foreground">
          <span className="rounded-full border px-2.5 py-0.5">GPay</span>
          <span className="rounded-full border px-2.5 py-0.5">PhonePe</span>
          <span className="rounded-full border px-2.5 py-0.5">Paytm</span>
          <span className="rounded-full border px-2.5 py-0.5">BHIM</span>
        </div>

        {upiUri && !demoUpiId ? (
          <Button variant="outline" size="sm" className="h-9 rounded-full gap-1.5" asChild>
            <a href={upiUri}>
              <ExternalLink className="h-3.5 w-3.5" />
              {t("Open UPI App", "UPI ऐप में खोलें")}
            </a>
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}
