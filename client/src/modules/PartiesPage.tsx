import { useCallback, useEffect, useState } from "react";
import { BookText, CheckCircle2, ChevronDown, ChevronUp, IndianRupee, Phone, Plus, Users } from "lucide-react";
import { toast } from "sonner";
import { FieldError, FormErrorBanner } from "@/components/common/FormFeedback";
import { OdooControlPanel } from "@/components/common/OdooControlPanel";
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
import { commerceService, type PartyRecord } from "@/services/commerceService";
import { formatDate, formatPaiseToInr, parseRupeesToPaise } from "@/utils/formatters";
import { parseFormErrorState, type FormErrorState } from "@/utils/formErrors";

export function PartiesPage() {
  const { activeBusinessId } = useAuth();
  const { t } = useLanguage();
  const [customers, setCustomers] = useState<PartyRecord[]>([]);
  const [suppliers, setSuppliers] = useState<PartyRecord[]>([]);
  const [search, setSearch] = useState("");
  const [createType, setCreateType] = useState<"CUSTOMER" | "SUPPLIER" | null>(null);
  const [showOptional, setShowOptional] = useState(false);
  const [partyError, setPartyError] = useState<FormErrorState | null>(null);

  const [settleTarget, setSettleTarget] = useState<{
    partyType: "CUSTOMER" | "SUPPLIER";
    party: PartyRecord;
  } | null>(null);
  const [settleAmount, setSettleAmount] = useState("");
  const [settleMode, setSettleMode] = useState("CASH");

  const [ledgerData, setLedgerData] = useState<{
    title: string;
    outstandingPaise: number;
    entries: Array<{ id: string; ref: string; amountPaise: number; date: string; status: string }>;
  } | null>(null);

  const [form, setForm] = useState({
    name: "",
    mobile: "",
    email: "",
    gstin: "",
    state: "",
    city: "",
    customerCategory: "RETAIL"
  });

  const loadData = useCallback(async () => {
    if (!activeBusinessId) return;
    try {
      const [c, s] = await Promise.all([
        commerceService.listCustomers(),
        commerceService.listSuppliers()
      ]);
      setCustomers(c);
      setSuppliers(s);
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  }, [activeBusinessId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.name.trim().length < 2) errs.name = t("Enter full name (min 2 letters)", "पूरा नाम लिखें");
    if (!/^[0-9+\-\s]{10,15}$/.test(form.mobile.trim())) {
      errs.mobile = t("Enter a valid 10-digit mobile number", "सही 10 अंकों का नंबर लिखें");
    }
    if (Object.keys(errs).length > 0) {
      setPartyError({
        summary: Object.values(errs).join(" • "),
        details: Object.entries(errs).map(([field, message]) => ({ field, message })),
        fieldErrors: errs
      });
      return;
    }
    setPartyError(null);
    try {
      if (createType === "CUSTOMER") {
        await commerceService.createCustomer(form);
        toast.success(t("Customer saved", "ग्राहक जुड़ गया"));
      } else {
        await commerceService.createSupplier(form);
        toast.success(t("Supplier saved", "सप्लायर जुड़ गया"));
      }
      setCreateType(null);
      setShowOptional(false);
      setForm({ name: "", mobile: "", email: "", gstin: "", state: "", city: "", customerCategory: "RETAIL" });
      void loadData();
    } catch (err) {
      const parsed = parseFormErrorState(err);
      setPartyError(parsed);
      if (parsed.fieldErrors.gstin) setShowOptional(true);
      toast.error(parsed.summary);
    }
  };

  const handleSettle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleTarget) return;
    try {
      await commerceService.recordSettlement({
        partyType: settleTarget.partyType,
        partyId: settleTarget.party._id,
        amountPaise: parseRupeesToPaise(settleAmount),
        paymentMode: settleMode,
        notes: settleTarget.partyType === "CUSTOMER" ? "Customer udhar collection" : "Supplier payment"
      });
      toast.success(t("Payment recorded!", "पेमेंट दर्ज हो गया!"));
      setSettleTarget(null);
      setSettleAmount("");
      void loadData();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const openCustomerLedger = async (id: string) => {
    try {
      const res = await commerceService.getCustomerLedger(id);
      setLedgerData({
        title: `${res.customer.name}`,
        outstandingPaise: res.customer.outstandingPaise,
        entries: res.sales.map((s) => ({
          id: s._id,
          ref: s.invoiceNumber,
          amountPaise: s.grandTotalPaise,
          date: s.invoiceDate,
          status: s.status
        }))
      });
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const openSupplierLedger = async (id: string) => {
    try {
      const res = await commerceService.getSupplierLedger(id);
      setLedgerData({
        title: `${res.supplier.name}`,
        outstandingPaise: res.supplier.outstandingPaise,
        entries: res.purchases.map((p) => ({
          id: p._id,
          ref: p.purchaseNumber,
          amountPaise: p.grandTotalPaise,
          date: p.purchaseDate,
          status: p.status
        }))
      });
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const q = search.trim().toLowerCase();
  const filteredCustomers = q
    ? customers.filter((c) => c.name.toLowerCase().includes(q) || c.mobile.includes(q))
    : customers;
  const filteredSuppliers = q
    ? suppliers.filter((s) => s.name.toLowerCase().includes(q) || s.mobile.includes(q))
    : suppliers;

  return (
    <div className="space-y-5">
      <OdooControlPanel
        title={t("Customers & Suppliers", "ग्राहक और सप्लायर")}
        subtitle={t(
          "See who owes money, collect udhar in 1 tap, and view account books.",
          "किससे पैसा लेना है और किसे देना है — एक टैप में हिसाब देखें।"
        )}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("Search by name or phone...", "नाम या नंबर से खोजें...")}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-9 rounded-xl"
              onClick={() => setCreateType("SUPPLIER")}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              {t("Add Supplier", "सप्लायर जोड़ें")}
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-9 rounded-xl px-4 font-semibold"
              onClick={() => setCreateType("CUSTOMER")}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              {t("New Customer", "ग्राहक जोड़ें")}
            </Button>
          </div>
        }
      />

      <Tabs defaultValue="customers" className="space-y-4">
        <TabsList className="grid h-11 w-full max-w-sm grid-cols-2 rounded-full p-1">
          <TabsTrigger value="customers" className="rounded-full text-xs font-semibold sm:text-sm">
            {t("Customers", "ग्राहक")} ({customers.length})
          </TabsTrigger>
          <TabsTrigger value="suppliers" className="rounded-full text-xs font-semibold sm:text-sm">
            {t("Suppliers", "सप्लायर")} ({suppliers.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="customers" className="space-y-3">
          {filteredCustomers.length === 0 ? (
            <Card className="rounded-2xl border p-8 text-center">
              <Users className="mx-auto h-10 w-10 text-muted-foreground" />
              <p className="mt-3 text-base font-bold">
                {t("No customers saved yet", "अभी कोई ग्राहक नहीं जुड़ा है")}
              </p>
              <Button className="mt-4 h-11 rounded-2xl px-6" onClick={() => setCreateType("CUSTOMER")}>
                <Plus className="mr-1.5 h-4 w-4" />
                {t("Add First Customer", "पहला ग्राहक जोड़ें")}
              </Button>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {filteredCustomers.map((c) => (
                <Card key={c._id} className="rounded-2xl border">
                  <CardContent className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-base font-bold">{c.name}</p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Phone className="h-3.5 w-3.5" />
                          {c.mobile}
                        </p>
                      </div>
                      <Badge variant={c.outstandingPaise > 0 ? "warning" : "success"} className="rounded-full">
                        {c.outstandingPaise > 0
                          ? `${t("Due", "लेना है")}: ${formatPaiseToInr(c.outstandingPaise)}`
                          : t("Cleared", "हिसाब साफ़")}
                      </Badge>
                    </div>

                    <div className="flex gap-2 border-t pt-2.5">
                      {c.outstandingPaise > 0 ? (
                        <Button
                          type="button"
                          size="sm"
                          className="h-9 flex-1 rounded-xl gap-1.5"
                          onClick={() => {
                            setSettleTarget({ partyType: "CUSTOMER", party: c });
                            setSettleAmount((c.outstandingPaise / 100).toFixed(2));
                          }}
                        >
                          <IndianRupee className="h-3.5 w-3.5" />
                          {t("Collect Money", "पैसा लें")}
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-9 flex-1 rounded-xl gap-1.5"
                        onClick={() => void openCustomerLedger(c._id)}
                      >
                        <BookText className="h-3.5 w-3.5" />
                        {t("View Hisab", "खाता बही")}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="suppliers" className="space-y-3">
          {filteredSuppliers.length === 0 ? (
            <Card className="rounded-2xl border p-8 text-center">
              <Users className="mx-auto h-10 w-10 text-muted-foreground" />
              <p className="mt-3 text-base font-bold">
                {t("No suppliers saved yet", "अभी कोई सप्लायर नहीं जुड़ा है")}
              </p>
              <Button className="mt-4 h-11 rounded-2xl px-6" onClick={() => setCreateType("SUPPLIER")}>
                <Plus className="mr-1.5 h-4 w-4" />
                {t("Add First Supplier", "पहला सप्लायर जोड़ें")}
              </Button>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {filteredSuppliers.map((s) => (
                <Card key={s._id} className="rounded-2xl border">
                  <CardContent className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-base font-bold">{s.name}</p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Phone className="h-3.5 w-3.5" />
                          {s.mobile}
                        </p>
                      </div>
                      <Badge variant={s.outstandingPaise > 0 ? "warning" : "success"} className="rounded-full">
                        {s.outstandingPaise > 0
                          ? `${t("To Pay", "देना है")}: ${formatPaiseToInr(s.outstandingPaise)}`
                          : t("Cleared", "हिसाब साफ़")}
                      </Badge>
                    </div>

                    <div className="flex gap-2 border-t pt-2.5">
                      {s.outstandingPaise > 0 ? (
                        <Button
                          type="button"
                          size="sm"
                          className="h-9 flex-1 rounded-xl gap-1.5"
                          onClick={() => {
                            setSettleTarget({ partyType: "SUPPLIER", party: s });
                            setSettleAmount((s.outstandingPaise / 100).toFixed(2));
                          }}
                        >
                          <IndianRupee className="h-3.5 w-3.5" />
                          {t("Pay Money", "पैसा दें")}
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-9 flex-1 rounded-xl gap-1.5"
                        onClick={() => void openSupplierLedger(s._id)}
                      >
                        <BookText className="h-3.5 w-3.5" />
                        {t("View Hisab", "खाता बही")}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Simple Add Customer / Supplier Dialog */}
      <Dialog open={createType !== null} onOpenChange={(o) => !o && setCreateType(null)}>
        <DialogContent className="max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle>
              {createType === "CUSTOMER"
                ? t("Add New Customer", "नया ग्राहक जोड़ें")
                : t("Add New Supplier", "नया सप्लायर जोड़ें")}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} noValidate className="space-y-4">
            <FormErrorBanner error={partyError} titleEn="Could not save contact" titleHi="नाम सेव नहीं हो सका" />
            <div className="space-y-1.5">
              <Label className="font-semibold">{t("Full Name *", "पूरा नाम *")}</Label>
              <Input
                aria-invalid={Boolean(partyError?.fieldErrors.name)}
                className={`h-11 rounded-xl ${partyError?.fieldErrors.name ? "border-destructive" : ""}`}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={t("e.g., Ramesh Traders", "उदा. रमेश ट्रेडर्स")}
                required
              />
              <FieldError message={partyError?.fieldErrors.name} />
            </div>
            <div className="space-y-1.5">
              <Label className="font-semibold">{t("Mobile Number *", "मोबाइल नंबर *")}</Label>
              <Input
                aria-invalid={Boolean(partyError?.fieldErrors.mobile)}
                className={`h-11 rounded-xl ${partyError?.fieldErrors.mobile ? "border-destructive" : ""}`}
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                placeholder="9876543210"
                required
              />
              <FieldError message={partyError?.fieldErrors.mobile} />
            </div>

            <div className="rounded-2xl border bg-muted/25 p-3">
              <button
                type="button"
                onClick={() => setShowOptional((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-semibold text-muted-foreground"
              >
                <span>{t("Optional: GSTIN, City & Type", "वैकल्पिक: GSTIN, शहर")}</span>
                {showOptional ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
              {showOptional ? (
                <div className="mt-3 grid grid-cols-2 gap-3 border-t pt-3">
                  <Input
                    placeholder={t("City / State", "शहर / राज्य")}
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value })}
                  />
                  <Input
                    placeholder="GSTIN"
                    value={form.gstin}
                    onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                  />
                  {createType === "CUSTOMER" ? (
                    <div className="col-span-2">
                      <Select
                        value={form.customerCategory}
                        onValueChange={(v) => setForm({ ...form, customerCategory: v })}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="RETAIL">{t("Retail Customer", "खुदरा ग्राहक")}</SelectItem>
                          <SelectItem value="WHOLESALE">{t("Wholesale Customer", "होलसेल ग्राहक")}</SelectItem>
                          <SelectItem value="VIP">VIP</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            <Button type="submit" className="h-12 w-full rounded-2xl text-base font-bold">
              {t("Save", "सेव करें")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Quick 1-Tap Collect / Pay Settlement Dialog */}
      <Dialog open={settleTarget !== null} onOpenChange={(o) => !o && setSettleTarget(null)}>
        <DialogContent className="max-w-sm rounded-3xl">
          <DialogHeader>
            <DialogTitle>
              {settleTarget?.partyType === "CUSTOMER"
                ? t(`Receive from ${settleTarget?.party.name}`, `${settleTarget?.party.name} से प्राप्त राशि`)
                : t(`Pay ${settleTarget?.party.name}`, `${settleTarget?.party.name} को भुगतान`)}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSettle} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="font-semibold">{t("Amount (₹) *", "राशि (₹) *")}</Label>
              <Input
                className="h-12 rounded-xl text-lg font-bold"
                value={settleAmount}
                onChange={(e) => setSettleAmount(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              {["CASH", "UPI", "BANK_TRANSFER"].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSettleMode(mode)}
                  className={`h-10 rounded-xl border text-xs font-bold ${
                    settleMode === mode
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-background"
                  }`}
                >
                  {mode === "CASH" ? t("Cash", "नकद") : mode === "UPI" ? "UPI" : t("Bank", "बैंक")}
                </button>
              ))}
            </div>

            <Button type="submit" className="h-12 w-full rounded-2xl gap-2 text-base font-bold">
              <CheckCircle2 className="h-5 w-5" />
              {t("Save Payment", "पेमेंट दर्ज करें")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Party Ledger Drawer */}
      <Dialog open={ledgerData !== null} onOpenChange={(o) => !o && setLedgerData(null)}>
        <DialogContent className="max-w-lg rounded-3xl">
          {ledgerData ? (
            <>
              <DialogHeader>
                <DialogTitle>{ledgerData.title}</DialogTitle>
              </DialogHeader>
              <div className="rounded-2xl bg-secondary p-3.5 text-sm">
                <span className="text-muted-foreground">{t("Balance", "बाकी हिसाब")}: </span>
                <strong className="text-base">{formatPaiseToInr(ledgerData.outstandingPaise)}</strong>
              </div>
              <div className="max-h-72 space-y-2 overflow-y-auto">
                {ledgerData.entries.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    {t("No bills in this account yet.", "अभी तक कोई लेन-देन नहीं हुआ है।")}
                  </p>
                ) : (
                  ledgerData.entries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between rounded-xl border p-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold">{entry.ref}</p>
                        <p className="text-muted-foreground">{formatDate(entry.date)}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">{formatPaiseToInr(entry.amountPaise)}</p>
                        <Badge variant="outline">{entry.status}</Badge>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
