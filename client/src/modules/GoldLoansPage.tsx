import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Coins, IndianRupee, MessageCircle, Phone, Plus, QrCode, Unlock } from "lucide-react";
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
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { extractApiError } from "@/services/apiClient";
import { industryService } from "@/services/industryService";
import {
  formatBpsToPercent,
  formatDate,
  formatPaiseToInr,
  parseRupeesToPaise
} from "@/utils/formatters";
import { parseFormErrorState, type FormErrorState } from "@/utils/formErrors";

export function GoldLoansPage() {
  const { activeBusinessId } = useAuth();
  const { t } = useLanguage();
  const [loans, setLoans] = useState<Awaited<ReturnType<typeof industryService.listGoldLoans>>>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [repayLoanId, setRepayLoanId] = useState<string | null>(null);
  const [qrTarget, setQrTarget] = useState<{ amountPaise: number; note: string } | null>(null);
  const [loanError, setLoanError] = useState<FormErrorState | null>(null);

  const [form, setForm] = useState({
    fullName: "",
    mobile: "",
    address: "",
    idType: "AADHAAR",
    idNumber: "",
    principal: "50000",
    monthlyInterestPercent: "1.5",
    tenureMonths: "12",
    itemDescription: "Gold Necklace / Bangles",
    purity: "22K",
    grossWeightGrams: "15",
    netWeightGrams: "14.5",
    valuation: "85000",
    photoUrls: [] as string[]
  });

  const [repayForm, setRepayForm] = useState({
    paymentType: "INTEREST",
    amount: "",
    paymentMode: "UPI"
  });

  const loadLoans = useCallback(async () => {
    if (!activeBusinessId) return;
    try {
      const list = await industryService.listGoldLoans();
      setLoans(list);
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  }, [activeBusinessId]);

  useEffect(() => {
    void loadLoans();
  }, [loadLoans]);

  const handleCreateLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.fullName.trim().length < 2) errs.fullName = t("Enter borrower name", "ग्राहक का नाम लिखें");
    if (!/^[0-9+\-\s]{10,15}$/.test(form.mobile.trim())) errs.mobile = t("Enter valid 10-digit mobile", "सही मोबाइल नंबर लिखें");
    if (form.address.trim().length < 3) errs.address = t("Enter village or home address", "पता लिखें");
    if (!form.idNumber.trim()) errs.idNumber = t("Enter Aadhaar / PAN / ID number", "पहचान पत्र नंबर लिखें");
    if (Number(form.principal) <= 0) errs.principal = t("Loan amount must be > 0", "लोन राशि 0 से अधिक हो");
    if (Object.keys(errs).length > 0) {
      setLoanError({
        summary: Object.values(errs).join(" • "),
        details: Object.entries(errs).map(([field, message]) => ({ field, message })),
        fieldErrors: errs
      });
      return;
    }
    setLoanError(null);
    try {
      await industryService.createGoldLoan({
        customerKyc: {
          fullName: form.fullName,
          mobile: form.mobile,
          address: form.address,
          idType: form.idType,
          idNumber: form.idNumber
        },
        sanctionedPrincipalPaise: parseRupeesToPaise(form.principal),
        monthlyInterestBps: Math.round(Number(form.monthlyInterestPercent) * 100),
        tenureMonths: Number(form.tenureMonths),
        pledgedItems: [
          {
            itemDescription: form.itemDescription,
            purity: form.purity,
            grossWeightMg: Math.round(Number(form.grossWeightGrams) * 1000),
            netWeightMg: Math.round(Number(form.netWeightGrams) * 1000),
            valuationPaise: parseRupeesToPaise(form.valuation),
            photoUrls: form.photoUrls
          }
        ]
      });
      setCreateOpen(false);
      setForm((prev) => ({ ...prev, fullName: "", mobile: "", idNumber: "", photoUrls: [] }));
      toast.success(t("Gold loan saved safely!", "गोल्ड लोन सुरक्षित दर्ज हो गया!"));
      void loadLoans();
    } catch (err) {
      const parsed = parseFormErrorState(err);
      setLoanError(parsed);
      toast.error(parsed.summary);
    }
  };

  const handleRepay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repayLoanId) return;
    try {
      await industryService.recordLoanRepayment(repayLoanId, {
        paymentType: repayForm.paymentType,
        amountPaise: parseRupeesToPaise(repayForm.amount),
        paymentMode: repayForm.paymentMode
      });
      setRepayLoanId(null);
      setRepayForm({ paymentType: "INTEREST", amount: "", paymentMode: "UPI" });
      toast.success(t("Payment recorded!", "ब्याज/किस्त जमा हो गई!"));
      void loadLoans();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const handleRelease = async (loanId: string) => {
    try {
      await industryService.releaseGoldLoanItems(loanId);
      toast.success(t("Gold marked returned to customer", "गिरवी सोना ग्राहक को वापस कर दिया गया"));
      void loadLoans();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const handleRemind = (name: string, loanNo: string, interestPaise: number, dueDate: string) => {
    const msg = `Namaste ${name}, reminder for Gold Loan ${loanNo}. Monthly interest ${formatPaiseToInr(interestPaise)} is due on ${formatDate(dueDate)}.`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-5">
      <OdooControlPanel
        title={t("Gold Loans & Pledged Items", "गोल्ड लोन और गिरवी हिसाब")}
        subtitle={t(
          "Track gold weight, monthly interest, customer KYC & repayments simply.",
          "गिरवी सोने का वजन, मासिक ब्याज, ग्राहक पहचान और वापसी आसान बनाएं।"
        )}
        actions={
          <Button
            type="button"
            size="sm"
            className="h-9 rounded-xl px-4 font-semibold"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            {t("New Gold Loan", "नया गोल्ड लोन दें")}
          </Button>
        }
      />

      {loans.length === 0 ? (
        <Card className="rounded-2xl border p-8 text-center">
          <Coins className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-3 text-base font-bold">
            {t("No gold loans given yet", "अभी कोई गोल्ड लोन दर्ज नहीं है")}
          </p>
          <Button className="mt-4 h-11 rounded-2xl px-6" onClick={() => setCreateOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            {t("Add First Gold Loan", "पहला गोल्ड लोन जोड़ें")}
          </Button>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {loans.map((loan) => (
            <Card key={loan._id} className="rounded-2xl border">
              <CardContent className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-base font-bold">{loan.customerKyc.fullName}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Phone className="h-3.5 w-3.5" />
                      {loan.customerKyc.mobile} • {loan.loanNumber}
                    </p>
                  </div>
                  <Badge variant={loan.status === "CLOSED" ? "success" : "warning"} className="rounded-full">
                    {loan.status}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted/40 p-3 text-xs">
                  <div>
                    <p className="text-muted-foreground">{t("Loan Balance", "बाकी मूलधन")}</p>
                    <p className="text-sm font-extrabold text-primary">
                      {formatPaiseToInr(loan.outstandingPrincipalPaise)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">
                      {t("Monthly Interest", "मासिक ब्याज")} ({formatBpsToPercent(loan.monthlyInterestBps)})
                    </p>
                    <p className="text-sm font-bold">{formatPaiseToInr(loan.monthlyInterestPaise)}</p>
                  </div>
                </div>

                <p className="text-xs text-muted-foreground">
                  {t("Due Date", "अगली तारीख")}: <strong>{formatDate(loan.dueDate)}</strong>
                </p>

                <div className="flex flex-wrap gap-2 border-t pt-2.5">
                  {loan.status !== "CLOSED" ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        className="h-9 flex-1 rounded-xl gap-1.5"
                        onClick={() => {
                          setRepayLoanId(loan._id);
                          setRepayForm({
                            paymentType: "INTEREST",
                            amount: (loan.monthlyInterestPaise / 100).toFixed(2),
                            paymentMode: "CASH"
                          });
                        }}
                      >
                        <IndianRupee className="h-3.5 w-3.5" />
                        {t("Collect Interest / Pay", "ब्याज / पैसा लें")}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-9 rounded-xl border-indigo-300 bg-indigo-50/70 text-indigo-800"
                        onClick={() =>
                          setQrTarget({
                            amountPaise: loan.monthlyInterestPaise,
                            note: `Loan ${loan.loanNumber} Interest`
                          })
                        }
                        aria-label="Show Payment QR"
                      >
                        <QrCode className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-9 rounded-xl"
                        onClick={() =>
                          handleRemind(
                            loan.customerKyc.fullName,
                            loan.loanNumber,
                            loan.monthlyInterestPaise,
                            loan.dueDate
                          )
                        }
                        aria-label="Send WhatsApp Reminder"
                      >
                        <MessageCircle className="h-4 w-4 text-emerald-600" />
                      </Button>
                    </>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-9 flex-1 rounded-xl gap-1.5"
                      onClick={() => void handleRelease(loan._id)}
                    >
                      <Unlock className="h-4 w-4 text-emerald-600" />
                      {t("Return Gold Items", "गिरवी सोना वापस करें")}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Gold Loan Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto rounded-3xl">
          <DialogHeader>
            <DialogTitle>{t("Give New Gold Loan", "नया गोल्ड लोन दर्ज करें")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateLoan} noValidate className="grid gap-3 sm:grid-cols-2">
            <FormErrorBanner error={loanError} titleEn="Could not create gold loan" titleHi="लोन सेव नहीं हो सका" className="sm:col-span-2" />
            <div className="space-y-1">
              <Label className="font-semibold">{t("Borrower Name *", "ग्राहक का नाम *")}</Label>
              <Input
                aria-invalid={Boolean(loanError?.fieldErrors.fullName)}
                className={`h-11 rounded-xl ${loanError?.fieldErrors.fullName ? "border-destructive" : ""}`}
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                required
              />
              <FieldError message={loanError?.fieldErrors.fullName} />
            </div>
            <div className="space-y-1">
              <Label className="font-semibold">{t("Mobile Number *", "मोबाइल नंबर *")}</Label>
              <Input
                aria-invalid={Boolean(loanError?.fieldErrors.mobile)}
                className={`h-11 rounded-xl ${loanError?.fieldErrors.mobile ? "border-destructive" : ""}`}
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                required
              />
              <FieldError message={loanError?.fieldErrors.mobile} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label className="font-semibold">{t("Village / Home Address *", "गांव / घर का पता *")}</Label>
              <Input
                aria-invalid={Boolean(loanError?.fieldErrors.address)}
                className={`h-11 rounded-xl ${loanError?.fieldErrors.address ? "border-destructive" : ""}`}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                required
              />
              <FieldError message={loanError?.fieldErrors.address} />
            </div>
            <div className="space-y-1">
              <Label>{t("ID Type", "पहचान पत्र")}</Label>
              <Select value={form.idType} onValueChange={(v) => setForm({ ...form, idType: v })}>
                <SelectTrigger className="h-11 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="AADHAAR">Aadhaar</SelectItem>
                  <SelectItem value="PAN">PAN</SelectItem>
                  <SelectItem value="VOTER_ID">Voter ID</SelectItem>
                  <SelectItem value="PASSPORT">Passport</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>{t("ID Number *", "पहचान नंबर *")}</Label>
              <Input
                aria-invalid={Boolean(loanError?.fieldErrors.idNumber)}
                className={`h-11 rounded-xl ${loanError?.fieldErrors.idNumber ? "border-destructive" : ""}`}
                value={form.idNumber}
                onChange={(e) => setForm({ ...form, idNumber: e.target.value })}
                required
              />
              <FieldError message={loanError?.fieldErrors.idNumber} />
            </div>
            <div className="space-y-1">
              <Label className="font-semibold">{t("Loan Given (₹) *", "लोन राशि (₹) *")}</Label>
              <Input
                className="h-11 rounded-xl"
                value={form.principal}
                onChange={(e) => setForm({ ...form, principal: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="font-semibold">{t("Monthly Interest (%) *", "मासिक ब्याज (%) *")}</Label>
              <Input
                className="h-11 rounded-xl"
                value={form.monthlyInterestPercent}
                onChange={(e) => setForm({ ...form, monthlyInterestPercent: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label className="font-semibold">{t("Gold Item Description *", "गिरवी गहने का विवरण *")}</Label>
              <Input
                className="h-11 rounded-xl"
                value={form.itemDescription}
                onChange={(e) => setForm({ ...form, itemDescription: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>{t("Purity & Net Weight (g)", "कैरेट और शुद्ध वजन (ग्राम)")}</Label>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  className="h-11 rounded-xl"
                  value={form.purity}
                  onChange={(e) => setForm({ ...form, purity: e.target.value.toUpperCase() })}
                />
                <Input
                  className="h-11 rounded-xl"
                  value={form.netWeightGrams}
                  onChange={(e) => setForm({ ...form, netWeightGrams: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>{t("Gold Value (₹) *", "सोने की कीमत (₹) *")}</Label>
              <Input
                className="h-11 rounded-xl"
                value={form.valuation}
                onChange={(e) => setForm({ ...form, valuation: e.target.value })}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <PhotoUploadPicker
                multiple
                entityType="GOLD_LOAN"
                value={form.photoUrls}
                onChange={(urls) => setForm({ ...form, photoUrls: urls })}
                labelEn="Pledged Gold Photo (Optional)"
                labelHi="गिरवी सोने की फोटो (वैकल्पिक)"
              />
            </div>
            <Button type="submit" className="h-12 rounded-2xl text-base font-bold sm:col-span-2">
              {t("Save Gold Loan", "गोल्ड लोन सेव करें")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Repayment Dialog */}
      <Dialog open={repayLoanId !== null} onOpenChange={(o) => !o && setRepayLoanId(null)}>
        <DialogContent className="max-w-sm rounded-3xl">
          <DialogHeader>
            <DialogTitle>{t("Receive Loan Payment", "लोन पैसा जमा करें")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRepay} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="font-semibold">{t("Payment Type", "भुगतान का प्रकार")}</Label>
              <Select
                value={repayForm.paymentType}
                onValueChange={(v) => setRepayForm({ ...repayForm, paymentType: v })}
              >
                <SelectTrigger className="h-11 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="INTEREST">{t("Monthly Interest", "मासिक ब्याज")}</SelectItem>
                  <SelectItem value="PARTIAL">{t("Part Principal", "आंशिक मूलधन")}</SelectItem>
                  <SelectItem value="FULL_SETTLEMENT">{t("Full Close Loan", "पूरा हिसाब बंद")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="font-semibold">{t("Amount (₹) *", "राशि (₹) *")}</Label>
              <Input
                className="h-12 rounded-xl text-lg font-bold"
                value={repayForm.amount}
                onChange={(e) => setRepayForm({ ...repayForm, amount: e.target.value })}
                required
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              {["CASH", "UPI", "BANK_TRANSFER"].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setRepayForm({ ...repayForm, paymentMode: m })}
                  className={`h-10 rounded-xl border text-xs font-bold ${
                    repayForm.paymentMode === m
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
              {t("Save Receipt", "रसीद सेव करें")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Loan Repayment UPI QR Dialog */}
      <Dialog open={qrTarget !== null} onOpenChange={(o) => !o && setQrTarget(null)}>
        <DialogContent className="max-w-sm rounded-3xl p-4 sm:p-5">
          <DialogHeader>
            <DialogTitle>{t("Gold Loan Interest QR", "ब्याज भुगतान QR")}</DialogTitle>
          </DialogHeader>
          {qrTarget ? (
            <UpiPaymentQrCard amountPaise={qrTarget.amountPaise} note={qrTarget.note} />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
