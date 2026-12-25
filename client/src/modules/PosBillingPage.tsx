import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileDown,
  MessageCircle,
  Minus,
  Package,
  Plus,
  QrCode,
  Receipt,
  Search,
  ShoppingBag,
  Trash2,
  XCircle
} from "lucide-react";
import { toast } from "sonner";
import { UpiPaymentQrCard } from "@/components/common/UpiPaymentQrCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { extractApiError } from "@/services/apiClient";
import {
  commerceService,
  downloadAuthenticatedFile,
  type PartyRecord,
  type ProductRecord,
  type SaleRecord
} from "@/services/commerceService";
import { resolveAssetUrl } from "@/utils/cdn";
import { formatDateTime, formatPaiseToInr, parseRupeesToPaise } from "@/utils/formatters";

interface CartLine {
  product: ProductRecord;
  quantity: string;
}

export function PosBillingPage() {
  const { activeBusinessId } = useAuth();
  const { t } = useLanguage();
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [customers, setCustomers] = useState<PartyRecord[]>([]);
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [productQuery, setProductQuery] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [latestSale, setLatestSale] = useState<SaleRecord | null>(null);
  const [qrModal, setQrModal] = useState<{ amountPaise: number; note: string } | null>(null);

  const [customerId, setCustomerId] = useState<string>("WALK_IN");
  const [walkInName, setWalkInName] = useState("");
  const [walkInMobile, setWalkInMobile] = useState("");
  const [priceTier, setPriceTier] = useState<"SELLING" | "WHOLESALE" | "RETAIL">("SELLING");
  const [paymentMode, setPaymentMode] = useState("CASH");
  const [paidAmount, setPaidAmount] = useState("");
  const [discountAmount, setDiscountAmount] = useState("0");
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [prescriptionVerified, setPrescriptionVerified] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadAll = useCallback(async () => {
    if (!activeBusinessId) return;
    try {
      const [p, c, s] = await Promise.all([
        commerceService.listProducts(),
        commerceService.listCustomers(),
        commerceService.listSales()
      ]);
      setProducts(p);
      setCustomers(c);
      setSales(s);
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  }, [activeBusinessId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const matchingProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return products.slice(0, 12);
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.barcode ?? "").toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [products, productQuery]);

  const addToCart = (product: ProductRecord) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.product._id === product._id);
      if (existing) {
        return prev.map((c) =>
          c.product._id === product._id
            ? { ...c, quantity: String(Number(c.quantity || 0) + 1) }
            : c
        );
      }
      return [...prev, { product, quantity: "1" }];
    });
  };

  const stepQuantity = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.product._id !== productId) return c;
          const next = Number(c.quantity || 0) + delta;
          if (next <= 0) return null;
          return { ...c, quantity: String(Number(next.toFixed(2))) };
        })
        .filter((x): x is CartLine => x !== null)
    );
  };

  const estimatedTotalPaise = useMemo(() => {
    let sum = 0;
    for (const line of cart) {
      const qty = Number(line.quantity || 0);
      const rate =
        priceTier === "WHOLESALE" && line.product.wholesalePricePaise > 0
          ? line.product.wholesalePricePaise
          : line.product.sellingPricePaise;
      const base = Math.round(rate * qty);
      const gst = Math.round((base * line.product.gstRateBps) / 10000);
      sum += base + gst;
    }
    return Math.max(0, sum - parseRupeesToPaise(discountAmount || 0));
  }, [cart, priceTier, discountAmount]);

  const needsPrescription = cart.some((c) => Boolean(c.product.attributes?.isPrescriptionRequired));

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      toast.error(t("Tap at least one item first", "पहले कम से कम एक सामान चुनें"));
      return;
    }
    setSubmitting(true);
    try {
      const sale = await commerceService.createSale({
        customerId: customerId !== "WALK_IN" ? customerId : undefined,
        walkInCustomerName:
          customerId === "WALK_IN" ? walkInName.trim() || "Walk-in Customer" : undefined,
        walkInCustomerMobile:
          customerId === "WALK_IN" && walkInMobile.trim() ? walkInMobile.trim() : undefined,
        priceTier,
        items: cart.map((c) => ({
          productId: c.product._id,
          quantityMilli: Math.round(Number(c.quantity || 1) * 1000)
        })),
        invoiceDiscountPaise: parseRupeesToPaise(discountAmount || 0),
        paymentMode,
        ...(paidAmount.trim() !== "" ? { paidPaise: parseRupeesToPaise(paidAmount) } : {}),
        prescriptionVerified
      });
      setLatestSale(sale);
      toast.success(
        t(`Bill ${sale.invoiceNumber} ready!`, `बिल ${sale.invoiceNumber} बन गया!`),
        {
          description: `${t("Total", "कुल")}: ${formatPaiseToInr(sale.grandTotalPaise)}`
        }
      );
      setCart([]);
      setPaidAmount("");
      setDiscountAmount("0");
      setWalkInName("");
      setWalkInMobile("");
      setPrescriptionVerified(false);
      void loadAll();
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPdf = async (sale: SaleRecord) => {
    try {
      await downloadAuthenticatedFile(`/sales/${sale._id}/pdf`, `${sale.invoiceNumber}.pdf`);
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const handleShareWhatsApp = async (sale: SaleRecord) => {
    try {
      const res = await commerceService.shareSale(sale._id, "WHATSAPP");
      if (res.whatsappUrl) {
        window.open(res.whatsappUrl, "_blank", "noopener,noreferrer");
      }
      toast.success(t("Opening WhatsApp...", "व्हाट्सऐप खुल रहा है..."));
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const handleCancelSale = async (saleId: string) => {
    try {
      await commerceService.cancelSale(saleId, "Cancelled by user");
      toast.success(t("Bill cancelled & stock added back", "बिल रद्द हुआ और स्टॉक वापस जुड़ गया"));
      if (latestSale?._id === saleId) setLatestSale(null);
      void loadAll();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const quickPayModes = [
    { code: "CASH", en: "Cash", hi: "नकद" },
    { code: "UPI", en: "UPI / QR", hi: "UPI" },
    { code: "CREDIT", en: "Udhar", hi: "उधार" }
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
          {t("Make a Bill", "नया बिल बनाएं")}
        </h1>
        <p className="text-xs text-muted-foreground sm:text-sm">
          {t(
            "Tap items, pick Cash / UPI / Udhar, and share on WhatsApp.",
            "सामान चुनें, नकद/UPI/उधार दबाएं और व्हाट्सऐप पर बिल भेजें।"
          )}
        </p>
      </div>

      {/* Instant Share Receipt Banner Right After Billing */}
      {latestSale ? (
        <Card className="rounded-2xl border-primary/40 bg-primary/5">
          <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold">
                  {t("Bill Saved!", "बिल बन गया!")} • {latestSale.invoiceNumber}
                </p>
                <p className="text-xs text-muted-foreground">
                  {latestSale.customerSnapshot.name} • {formatPaiseToInr(latestSale.grandTotalPaise)}
                  {latestSale.duePaise > 0
                    ? ` (${t("Due", "बाकी")}: ${formatPaiseToInr(latestSale.duePaise)})`
                    : ""}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setQrModal({
                    amountPaise: latestSale.duePaise > 0 ? latestSale.duePaise : latestSale.grandTotalPaise,
                    note: `Bill ${latestSale.invoiceNumber}`
                  })
                }
                className="h-10 rounded-xl border-indigo-300 bg-indigo-50 text-indigo-800 gap-1.5"
              >
                <QrCode className="h-4 w-4" />
                {t("Show Pay QR", "पेमेंट QR")}
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => void handleShareWhatsApp(latestSale)}
                className="h-10 rounded-xl gap-1.5"
              >
                <MessageCircle className="h-4 w-4" />
                {t("Send WhatsApp", "व्हाट्सऐप भेजें")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void handleDownloadPdf(latestSale)}
                className="h-10 rounded-xl gap-1.5"
              >
                <FileDown className="h-4 w-4" />
                {t("PDF Bill", "PDF बिल")}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Tabs defaultValue="pos" className="space-y-4">
        <TabsList className="grid h-11 w-full max-w-sm grid-cols-2 rounded-full p-1">
          <TabsTrigger value="pos" className="rounded-full text-xs font-semibold sm:text-sm">
            {t("New Bill", "नया बिल")}
          </TabsTrigger>
          <TabsTrigger value="history" className="rounded-full text-xs font-semibold sm:text-sm">
            {t("Past Bills", "पुराने बिल")} ({sales.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pos">
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Step 1: Large Touchable Item Picker */}
            <Card className="rounded-2xl border lg:col-span-7">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold">
                  {t("1. Tap Items to Add", "1. सामान चुनने के लिए दबाएं")}
                </CardTitle>
                <div className="relative pt-1">
                  <Search className="absolute left-3.5 top-4 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="h-11 rounded-xl pl-10 text-base"
                    value={productQuery}
                    onChange={(e) => setProductQuery(e.target.value)}
                    placeholder={t("Search item name...", "सामान का नाम लिखें...")}
                  />
                </div>
              </CardHeader>
              <CardContent className="grid gap-2.5 sm:grid-cols-2">
                {matchingProducts.length === 0 ? (
                  <p className="col-span-2 py-8 text-center text-sm text-muted-foreground">
                    {t("No items found. Add items in Stock tab first.", "कोई सामान नहीं मिला। पहले स्टॉक में सामान जोड़ें।")}
                  </p>
                ) : (
                  matchingProducts.map((p) => {
                    const inCart = cart.find((c) => c.product._id === p._id);
                    const stockQty = (p.totalStockMilli ?? 0) / 1000;
                    return (
                      <button
                        key={p._id}
                        type="button"
                        onClick={() => addToCart(p)}
                        className={`flex min-h-[82px] items-center justify-between gap-2.5 rounded-2xl border p-3 text-left transition-all ${
                          inCart
                            ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                            : "hover:border-primary/40 hover:bg-muted/40"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          {p.imageUrl ? (
                            <img
                              src={resolveAssetUrl(p.imageUrl)}
                              alt={p.name}
                              className="h-12 w-12 shrink-0 rounded-xl border object-cover"
                            />
                          ) : (
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                              <Package className="h-5 w-5" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-foreground">{p.name}</p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {t("Stock", "स्टॉक")}: {stockQty} {p.unit}
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-sm font-extrabold text-primary">
                            {formatPaiseToInr(p.sellingPricePaise)}
                          </p>
                          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-primary">
                            {inCart ? `${inCart.quantity} ×` : <Plus className="h-3.5 w-3.5" />}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </CardContent>
            </Card>

            {/* Step 2: Bill Summary & 1-Tap Checkout */}
            <Card className="rounded-2xl border lg:col-span-5">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between text-base font-bold">
                  <span className="flex items-center gap-2">
                    <ShoppingBag className="h-4 w-4 text-primary" />
                    {t("2. Bill Basket", "2. बिल की सूची")}
                  </span>
                  <Badge variant="secondary" className="rounded-full">
                    {cart.length} {t("items", "आइटम")}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCheckout} className="space-y-4">
                  {/* Cart lines with oversized - / + steppers */}
                  {cart.length === 0 ? (
                    <div className="rounded-2xl border border-dashed py-6 text-center text-xs text-muted-foreground">
                      {t("Tap any item on the left to start the bill", "बिल शुरू करने के लिए बाईं ओर सामान दबाएं")}
                    </div>
                  ) : (
                    <div className="max-h-60 space-y-2 overflow-y-auto pr-0.5">
                      {cart.map((line) => (
                        <div
                          key={line.product._id}
                          className="flex items-center justify-between gap-2 rounded-xl border bg-background p-2.5"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">{line.product.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {formatPaiseToInr(line.product.sellingPricePaise)} / {line.product.unit}
                            </p>
                          </div>

                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="h-9 w-9 rounded-xl"
                              onClick={() => stepQuantity(line.product._id, -1)}
                              aria-label="Decrease quantity"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </Button>
                            <Input
                              className="h-9 w-14 rounded-xl text-center text-sm font-bold"
                              value={line.quantity}
                              onChange={(e) =>
                                setCart((prev) =>
                                  prev.map((c) =>
                                    c.product._id === line.product._id
                                      ? { ...c, quantity: e.target.value }
                                      : c
                                  )
                                )
                              }
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="h-9 w-9 rounded-xl"
                              onClick={() => stepQuantity(line.product._id, 1)}
                              aria-label="Increase quantity"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-9 w-9 text-destructive"
                              onClick={() =>
                                setCart((prev) =>
                                  prev.filter((c) => c.product._id !== line.product._id)
                                )
                              }
                              aria-label="Remove item"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Simple Customer Picker */}
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold">{t("Customer", "ग्राहक")}</Label>
                    <Select value={customerId} onValueChange={setCustomerId}>
                      <SelectTrigger className="h-11 rounded-xl">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="WALK_IN">
                          {t("Cash / Walk-in Customer", "नकद / नया ग्राहक")}
                        </SelectItem>
                        {customers.map((c) => (
                          <SelectItem key={c._id} value={c._id}>
                            {c.name} ({c.mobile})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    {customerId === "WALK_IN" ? (
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          className="h-10 rounded-xl text-sm"
                          placeholder={t("Customer Name (Opt.)", "नाम (वैकल्पिक)")}
                          value={walkInName}
                          onChange={(e) => setWalkInName(e.target.value)}
                        />
                        <Input
                          className="h-10 rounded-xl text-sm"
                          placeholder={t("WhatsApp No. (Opt.)", "व्हाट्सऐप नंबर")}
                          value={walkInMobile}
                          onChange={(e) => setWalkInMobile(e.target.value)}
                        />
                      </div>
                    ) : null}
                  </div>

                  {/* 1-Tap Big Payment Mode Buttons */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">
                      {t("How is customer paying?", "पेमेंट कैसे मिला?")}
                    </Label>
                    <div className="grid grid-cols-3 gap-2">
                      {quickPayModes.map((m) => {
                        const active = paymentMode === m.code;
                        return (
                          <button
                            key={m.code}
                            type="button"
                            onClick={() => setPaymentMode(m.code)}
                            className={`h-11 rounded-xl border text-xs font-bold transition-all sm:text-sm ${
                              active
                                ? "border-primary bg-primary text-primary-foreground shadow-xs"
                                : "bg-background text-foreground hover:bg-muted/50"
                            }`}
                          >
                            {t(m.en, m.hi)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Collapsible Extra Options (Wholesale / Discount / Card / Partial Pay) */}
                  <div className="rounded-xl border bg-muted/25 px-3 py-2">
                    <button
                      type="button"
                      onClick={() => setShowMoreOptions((v) => !v)}
                      className="flex w-full items-center justify-between text-xs font-semibold text-muted-foreground"
                    >
                      <span>{t("Discount, Wholesale Rate or Half Pay", "छूट, होलसेल भाव या आधा पेमेंट")}</span>
                      {showMoreOptions ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>

                    {showMoreOptions ? (
                      <div className="mt-3 grid grid-cols-2 gap-2.5 border-t pt-3">
                        <div className="space-y-1">
                          <Label className="text-xs">{t("Rate Type", "भाव प्रकार")}</Label>
                          <Select
                            value={priceTier}
                            onValueChange={(v) =>
                              setPriceTier(v as "SELLING" | "WHOLESALE" | "RETAIL")
                            }
                          >
                            <SelectTrigger className="h-9 rounded-lg text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="SELLING">{t("Standard", "सामान्य")}</SelectItem>
                              <SelectItem value="WHOLESALE">{t("Wholesale", "होलसेल")}</SelectItem>
                              <SelectItem value="RETAIL">{t("Retail", "खुदरा")}</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1">
                          <Label className="text-xs">{t("Other Pay Mode", "अन्य पेमेंट")}</Label>
                          <Select value={paymentMode} onValueChange={setPaymentMode}>
                            <SelectTrigger className="h-9 rounded-lg text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="CASH">Cash</SelectItem>
                              <SelectItem value="UPI">UPI</SelectItem>
                              <SelectItem value="CREDIT">Udhar / Credit</SelectItem>
                              <SelectItem value="CARD">Card</SelectItem>
                              <SelectItem value="BANK_TRANSFER">Bank</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1">
                          <Label className="text-xs">{t("Discount (₹)", "छूट (₹)")}</Label>
                          <Input
                            className="h-9 rounded-lg text-xs"
                            value={discountAmount}
                            onChange={(e) => setDiscountAmount(e.target.value)}
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-xs">{t("Paid Now (₹)", "अभी दिया (₹)")}</Label>
                          <Input
                            className="h-9 rounded-lg text-xs"
                            placeholder={t("Full amount", "पूरा")}
                            value={paidAmount}
                            onChange={(e) => setPaidAmount(e.target.value)}
                          />
                        </div>
                      </div>
                    ) : null}
                  </div>

                  {needsPrescription ? (
                    <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
                      <Checkbox
                        id="rxVerify"
                        checked={prescriptionVerified}
                        onCheckedChange={(v) => setPrescriptionVerified(Boolean(v))}
                      />
                      <Label htmlFor="rxVerify" className="text-xs font-medium">
                        {t("Doctor prescription checked for medicine", "दवाई के लिए डॉक्टर का पर्चा देखा गया")}
                      </Label>
                    </div>
                  ) : null}

                  {paymentMode === "UPI" && estimatedTotalPaise > 0 ? (
                    <div className="flex justify-center">
                      <UpiPaymentQrCard
                        amountPaise={estimatedTotalPaise}
                        note={`Bill ${customerId === "WALK_IN" && walkInName ? walkInName : "Payment"}`}
                        compact
                      />
                    </div>
                  ) : null}

                  <div className="flex items-center justify-between rounded-2xl bg-secondary p-4">
                    <span className="text-sm font-semibold">{t("Total Bill", "कुल बिल")}</span>
                    <span className="text-2xl font-extrabold text-primary">
                      {formatPaiseToInr(estimatedTotalPaise)}
                    </span>
                  </div>

                  <Button
                    type="submit"
                    className="h-12 w-full rounded-2xl text-base font-bold gap-2"
                    disabled={submitting || cart.length === 0}
                  >
                    <Receipt className="h-5 w-5" />
                    {submitting
                      ? t("Saving Bill...", "बिल बन रहा है...")
                      : t("Save & Make Bill", "बिल पक्का करें")}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="history" className="space-y-3">
          {sales.length === 0 ? (
            <Card className="rounded-2xl border p-8 text-center text-sm text-muted-foreground">
              {t("No bills created yet.", "अभी तक कोई बिल नहीं बना है।")}
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {sales.map((s) => (
                <Card key={s._id} className="rounded-2xl border">
                  <CardContent className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-base font-bold">{s.customerSnapshot.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {s.invoiceNumber} • {formatDateTime(s.invoiceDate)}
                        </p>
                      </div>
                      <Badge
                        variant={
                          s.status === "PAID"
                            ? "success"
                            : s.status === "CANCELLED"
                              ? "destructive"
                              : "warning"
                        }
                      >
                        {s.status}
                      </Badge>
                    </div>

                    <div className="flex items-baseline justify-between border-t pt-2.5">
                      <div>
                        <p className="text-lg font-extrabold">{formatPaiseToInr(s.grandTotalPaise)}</p>
                        {s.duePaise > 0 ? (
                          <p className="text-xs font-semibold text-amber-600">
                            {t("Due", "बाकी")}: {formatPaiseToInr(s.duePaise)}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-9 rounded-xl border-indigo-300 text-indigo-700"
                          onClick={() =>
                            setQrModal({
                              amountPaise: s.duePaise > 0 ? s.duePaise : s.grandTotalPaise,
                              note: `Bill ${s.invoiceNumber}`
                            })
                          }
                          aria-label="Show Bill QR"
                        >
                          <QrCode className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-9 rounded-xl gap-1"
                          onClick={() => void handleShareWhatsApp(s)}
                        >
                          <MessageCircle className="h-4 w-4 text-emerald-600" />
                          <span className="text-xs">WhatsApp</span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-9 rounded-xl"
                          onClick={() => void handleDownloadPdf(s)}
                          aria-label="Download PDF"
                        >
                          <FileDown className="h-4 w-4" />
                        </Button>
                        {s.status !== "CANCELLED" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-9 rounded-xl text-destructive"
                            onClick={() => void handleCancelSale(s._id)}
                            aria-label="Cancel Bill"
                          >
                            <XCircle className="h-4 w-4" />
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* UPI Bill QR Dialog */}
      <Dialog open={qrModal !== null} onOpenChange={(o) => !o && setQrModal(null)}>
        <DialogContent className="max-w-sm rounded-3xl p-4 sm:p-5">
          <DialogHeader>
            <DialogTitle>{t("Bill UPI QR Code", "बिल का UPI QR कोड")}</DialogTitle>
          </DialogHeader>
          {qrModal ? (
            <UpiPaymentQrCard amountPaise={qrModal.amountPaise} note={qrModal.note} />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
