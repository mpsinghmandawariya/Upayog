import { useCallback, useEffect, useState } from "react";
import { CreditCard, Plus, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { extractApiError } from "@/services/apiClient";
import { commerceService, type PartyRecord, type PaymentRecord } from "@/services/commerceService";
import { getBusinessLane } from "@/utils/accessControl";
import { formatDateTime, formatPaiseToInr, parseRupeesToPaise } from "@/utils/formatters";

export function PaymentsPage() {
  const { activeBusinessId, activeBusinessDetails, hasPermission } = useAuth();
  const { t } = useLanguage();
  const lane = getBusinessLane(activeBusinessDetails?.business.businessType);
  const isShopOrJewellery = lane === "SHOP" || lane === "JEWELLERY";

  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [customers, setCustomers] = useState<PartyRecord[]>([]);
  const [suppliers, setSuppliers] = useState<PartyRecord[]>([]);
  const [open, setOpen] = useState(false);

  const [form, setForm] = useState({
    partyType: "CUSTOMER" as "CUSTOMER" | "SUPPLIER",
    partyId: "",
    amount: "",
    paymentMode: "UPI",
    notes: ""
  });

  const loadData = useCallback(async () => {
    if (!activeBusinessId) return;
    try {
      const pays = await commerceService.listPayments();
      setPayments(pays);
      if (isShopOrJewellery) {
        const [custs, sups] = await Promise.all([
          commerceService.listCustomers().catch(() => []),
          commerceService.listSuppliers().catch(() => [])
        ]);
        setCustomers(custs);
        setSuppliers(sups);
      }
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  }, [activeBusinessId, isShopOrJewellery]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRecordSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await commerceService.recordSettlement({
        partyType: form.partyType,
        partyId: form.partyId,
        amountPaise: parseRupeesToPaise(form.amount),
        paymentMode: form.paymentMode,
        notes: form.notes || undefined
      });
      setOpen(false);
      toast.success(t("Payment saved!", "पेमेंट सेव हो गया!"));
      void loadData();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const handleRefund = async (paymentId: string) => {
    try {
      await commerceService.refundPayment(paymentId, "Refunded by user");
      toast.success(t("Payment refunded", "पैसा वापस दर्ज हुआ"));
      void loadData();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const partyOptions = form.partyType === "CUSTOMER" ? customers : suppliers;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            {lane === "RENTAL"
              ? t("Rent Receipts & Payments", "किराया रसीद और पेमेंट")
              : lane === "GOLD_LOAN"
                ? t("Loan Payments & Receipts", "लोन भुगतान रसीदें")
                : t("All Payments & Receipts", "पेमेंट और रसीद")}
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {lane === "RENTAL"
              ? t("History of rent paid via Cash, UPI, Bank or Gateway.", "नकद, UPI और बैंक से आए किराए का पूरा हिसाब।")
              : lane === "GOLD_LOAN"
                ? t("History of interest and principal received.", "ब्याज और मूलधन की सभी रसीदें।")
                : t("Every Cash, UPI, Bank & Udhar payment in one place.", "नकद, UPI और उधार वसूली का पूरा हिसाब।")}
          </p>
        </div>

        {isShopOrJewellery && hasPermission("payments:record") ? (
          <Button type="button" className="h-10 rounded-full px-4 font-semibold" onClick={() => setOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            {t("Add Receipt", "नया पेमेंट लिखें")}
          </Button>
        ) : null}
      </div>

      {payments.length === 0 ? (
        <Card className="rounded-2xl border p-8 text-center">
          <CreditCard className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-3 text-base font-bold">
            {t("No payments recorded yet", "अभी तक कोई पेमेंट दर्ज नहीं है")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {lane === "RENTAL"
              ? t("Rent receipts appear automatically when you mark rent paid.", "किराया जमा करते ही रसीद यहां दिखेगी।")
              : lane === "GOLD_LOAN"
                ? t("Loan repayments appear automatically when you collect interest or principal.", "लोन का पैसा जमा होते ही रसीद यहां दिखेगी।")
                : t("Payments from bills and udhar collection appear here.", "बिल व उधार वसूली के पेमेंट यहां दिखेंगे।")}
          </p>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {payments.map((p) => (
            <Card key={p._id} className="rounded-2xl border">
              <CardContent className="flex items-center justify-between gap-3 p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold">{p.receiptNumber}</p>
                    <Badge variant="outline" className="rounded-full text-[10px]">
                      {p.paymentMode}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {p.referenceType} • {formatDateTime(p.paymentDate)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="text-right">
                    <p
                      className={`text-base font-extrabold ${
                        p.direction === "INBOUND" ? "text-emerald-600" : "text-amber-600"
                      }`}
                    >
                      {p.direction === "INBOUND" ? "+" : "-"}
                      {formatPaiseToInr(p.amountPaise)}
                    </p>
                    <Badge variant={p.status === "CAPTURED" ? "success" : "secondary"} className="text-[10px]">
                      {p.status}
                    </Badge>
                  </div>
                  {p.status === "CAPTURED" &&
                  p.referenceType !== "REFUND" &&
                  hasPermission("payments:refund") ? (
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-9 w-9 text-destructive"
                      onClick={() => void handleRefund(p._id)}
                      aria-label="Refund payment"
                    >
                      <RotateCcw className="h-4 w-4" />
                    </Button>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {isShopOrJewellery ? (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-w-sm rounded-3xl">
            <DialogHeader>
              <DialogTitle>{t("Record Payment", "पेमेंट दर्ज करें")}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleRecordSettlement} className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, partyType: "CUSTOMER", partyId: "" })}
                  className={`h-10 rounded-xl border text-xs font-bold ${
                    form.partyType === "CUSTOMER"
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-background"
                  }`}
                >
                  {t("From Customer (+)", "ग्राहक से मिला (+)")}
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, partyType: "SUPPLIER", partyId: "" })}
                  className={`h-10 rounded-xl border text-xs font-bold ${
                    form.partyType === "SUPPLIER"
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-background"
                  }`}
                >
                  {t("To Supplier (-)", "सप्लायर को दिया (-)")}
                </button>
              </div>

              <div className="space-y-1">
                <Label className="font-semibold">{t("Choose Person *", "नाम चुनें *")}</Label>
                <Select value={form.partyId} onValueChange={(v) => setForm({ ...form, partyId: v })}>
                  <SelectTrigger className="h-11 rounded-xl">
                    <SelectValue placeholder={t("Select name", "नाम चुनें")} />
                  </SelectTrigger>
                  <SelectContent>
                    {partyOptions.map((o) => (
                      <SelectItem key={o._id} value={o._id}>
                        {o.name} ({formatPaiseToInr(o.outstandingPaise)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-semibold">{t("Amount (₹) *", "राशि (₹) *")}</Label>
                  <Input
                    className="h-11 rounded-xl font-bold"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold">{t("Mode", "तरीका")}</Label>
                  <Select value={form.paymentMode} onValueChange={(v) => setForm({ ...form, paymentMode: v })}>
                    <SelectTrigger className="h-11 rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CASH">{t("Cash", "नकद")}</SelectItem>
                      <SelectItem value="UPI">UPI</SelectItem>
                      <SelectItem value="BANK_TRANSFER">{t("Bank", "बैंक")}</SelectItem>
                      <SelectItem value="CARD">{t("Card", "कार्ड")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Input
                className="h-11 rounded-xl"
                placeholder={t("Note (optional)", "टिप्पणी (वैकल्पिक)")}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />

              <Button type="submit" className="h-12 w-full rounded-2xl text-base font-bold" disabled={!form.partyId}>
                {t("Save Payment", "पेमेंट सेव करें")}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}
