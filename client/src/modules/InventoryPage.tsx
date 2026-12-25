import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Camera,
  ChevronDown,
  ChevronUp,
  FolderPlus,
  Minus,
  Package,
  Plus,
  SlidersHorizontal,
  Trash2
} from "lucide-react";
import { toast } from "sonner";
import { FieldError, FormErrorBanner } from "@/components/common/FormFeedback";
import { OdooControlPanel } from "@/components/common/OdooControlPanel";
import { PhotoUploadPicker } from "@/components/common/PhotoUploadPicker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { extractApiError } from "@/services/apiClient";
import { commerceService, type ProductRecord } from "@/services/commerceService";
import { resolveAssetUrl } from "@/utils/cdn";
import {
  formatBpsToPercent,
  formatDate,
  formatPaiseToInr,
  parseRupeesToPaise
} from "@/utils/formatters";
import { parseFormErrorState, type FormErrorState } from "@/utils/formErrors";

const UNITS = ["piece", "kg", "gram", "meter", "liter", "box", "packet", "roll", "custom"];

function generateAutoSku(name: string): string {
  const clean = name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 4);
  const rand = Math.floor(100 + Math.random() * 900);
  return `${clean || "ITEM"}-${rand}`;
}

export function InventoryPage() {
  const { activeBusinessId, activeBusinessDetails } = useAuth();
  const { t } = useLanguage();
  const businessType = activeBusinessDetails?.business.businessType ?? "OTHER";
  const branches = activeBusinessDetails?.branches ?? [];

  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [categories, setCategories] = useState<Array<{ _id: string; name: string }>>([]);
  const [lowStock, setLowStock] = useState<
    Array<{ productId: string; name: string; sku: string; unit: string; minStockMilli: number; currentStockMilli: number }>
  >([]);
  const [movements, setMovements] = useState<
    Array<{
      _id: string;
      movementType: string;
      quantityDeltaMilli: number;
      balanceAfterMilli: number;
      notes?: string;
      createdAt: string;
      productId?: { name: string; sku: string; unit: string };
      branchId?: { name: string; code: string };
    }>
  >([]);
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"kanban" | "list">("kanban");
  const [loading, setLoading] = useState(false);

  const [productOpen, setProductOpen] = useState(false);
  const [showExtraFields, setShowExtraFields] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [photoEditTarget, setPhotoEditTarget] = useState<ProductRecord | null>(null);
  const [productError, setProductError] = useState<FormErrorState | null>(null);
  const [categoryError, setCategoryError] = useState<FormErrorState | null>(null);
  const [adjustError, setAdjustError] = useState<FormErrorState | null>(null);
  const [transferError, setTransferError] = useState<FormErrorState | null>(null);

  const [catName, setCatName] = useState("");
  const [form, setForm] = useState({
    name: "",
    sku: "",
    barcode: "",
    imageUrl: "",
    hsnCode: "",
    categoryId: "",
    unit: "piece",
    purchasePrice: "100",
    sellingPrice: "150",
    wholesalePrice: "130",
    gstRatePercent: "18",
    openingStock: "10",
    minStock: "5",
    size: "",
    color: "",
    fabricType: "",
    batchNumber: "",
    expiryDate: "",
    imei: "",
    warrantyMonths: "",
    isPrescriptionRequired: false
  });

  const [adjustForm, setAdjustForm] = useState({
    branchId: branches[0]?.id ?? "",
    productId: "",
    direction: "IN" as "IN" | "OUT",
    quantity: "1",
    notes: ""
  });

  const [transferForm, setTransferForm] = useState({
    fromBranchId: branches[0]?.id ?? "",
    toBranchId: branches[1]?.id ?? "",
    productId: "",
    quantity: "1",
    notes: ""
  });

  const loadData = useCallback(async () => {
    if (!activeBusinessId) return;
    setLoading(true);
    try {
      const [prods, cats, low, movs] = await Promise.all([
        commerceService.listProducts(search || undefined),
        commerceService.listCategories(),
        commerceService.getLowStock(),
        commerceService.getStockMovements()
      ]);
      setProducts(prods);
      setCategories(cats);
      setLowStock(low);
      setMovements(movs);
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [activeBusinessId, search]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) {
      setCategoryError({
        summary: t("Group name is required", "श्रेणी का नाम लिखें"),
        details: [{ field: "name", message: t("Enter group name", "श्रेणी का नाम लिखें") }],
        fieldErrors: { name: t("Enter group name", "श्रेणी का नाम लिखें") }
      });
      return;
    }
    setCategoryError(null);
    try {
      await commerceService.createCategory({ name: catName });
      setCatName("");
      setCatOpen(false);
      toast.success(t("Category added", "नई श्रेणी बन गई"));
      void loadData();
    } catch (err) {
      const parsed = parseFormErrorState(err);
      setCategoryError(parsed);
      toast.error(parsed.summary);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.name.trim().length < 2) {
      errs.name = t("Enter item name (min 2 letters)", "सामान का नाम लिखें");
    }
    if (!form.sellingPrice || Number(form.sellingPrice) <= 0) {
      errs.sellingPrice = t("Selling price must be greater than 0", "बिक्री भाव 0 से अधिक होना चाहिए");
    }
    if (Object.keys(errs).length > 0) {
      setProductError({
        summary: Object.values(errs).join(" • "),
        details: Object.entries(errs).map(([field, message]) => ({ field, message })),
        fieldErrors: errs
      });
      return;
    }
    setProductError(null);
    try {
      await commerceService.createProduct({
        name: form.name,
        sku: form.sku.trim() || generateAutoSku(form.name),
        barcode: form.barcode || undefined,
        imageUrl: form.imageUrl || undefined,
        hsnCode: form.hsnCode || undefined,
        categoryId: form.categoryId || undefined,
        unit: form.unit,
        purchasePricePaise: parseRupeesToPaise(form.purchasePrice || form.sellingPrice),
        sellingPricePaise: parseRupeesToPaise(form.sellingPrice),
        wholesalePricePaise: parseRupeesToPaise(form.wholesalePrice || form.sellingPrice),
        retailPricePaise: parseRupeesToPaise(form.sellingPrice),
        gstRateBps: Math.round(Number(form.gstRatePercent || 0) * 100),
        openingStockMilli: Math.round(Number(form.openingStock || 0) * 1000),
        minStockMilli: Math.round(Number(form.minStock || 0) * 1000),
        attributes: {
          size: form.size || undefined,
          color: form.color || undefined,
          fabricType: form.fabricType || undefined,
          batchNumber: form.batchNumber || undefined,
          expiryDate: form.expiryDate || undefined,
          imei: form.imei || undefined,
          warrantyMonths: form.warrantyMonths ? Number(form.warrantyMonths) : undefined,
          isPrescriptionRequired: form.isPrescriptionRequired
        }
      });
      setProductOpen(false);
      setShowExtraFields(false);
      setForm((prev) => ({ ...prev, name: "", sku: "", barcode: "", imageUrl: "" }));
      toast.success(t("Item added to stock", "नया सामान स्टॉक में जुड़ गया"));
      void loadData();
    } catch (err) {
      const parsed = parseFormErrorState(err);
      setProductError(parsed);
      if (parsed.fieldErrors.sku || parsed.fieldErrors.barcode || parsed.fieldErrors.gstRateBps) {
        setShowExtraFields(true);
      }
      toast.error(parsed.summary);
    }
  };

  const handleQuickAdjust = async (productId: string, direction: "IN" | "OUT", qty = 1) => {
    const branchId = branches[0]?.id ?? branches[0]?._id;
    if (!branchId) {
      setAdjustForm((prev) => ({ ...prev, productId, direction }));
      setAdjustOpen(true);
      return;
    }
    try {
      await commerceService.adjustStock({
        branchId,
        productId,
        direction,
        quantityMilli: qty * 1000,
        notes: direction === "IN" ? "Quick +1 stock" : "Quick -1 stock"
      });
      toast.success(direction === "IN" ? t("Added +1 stock", "+1 स्टॉक जुड़ा") : t("Reduced -1 stock", "-1 स्टॉक घटा"));
      void loadData();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustForm.productId) {
      setAdjustError({
        summary: t("Select an item first", "पहले सामान चुनें"),
        details: [{ field: "productId", message: t("Please choose an item", "कृपया सामान चुनें") }],
        fieldErrors: { productId: t("Please choose an item", "कृपया सामान चुनें") }
      });
      return;
    }
    setAdjustError(null);
    try {
      await commerceService.adjustStock({
        branchId: adjustForm.branchId || branches[0]?.id || "",
        productId: adjustForm.productId,
        direction: adjustForm.direction,
        quantityMilli: Math.round(Number(adjustForm.quantity) * 1000),
        notes: adjustForm.notes || undefined
      });
      setAdjustOpen(false);
      toast.success(t("Stock updated", "स्टॉक अपडेट हो गया"));
      void loadData();
    } catch (err) {
      const parsed = parseFormErrorState(err);
      setAdjustError(parsed);
      toast.error(parsed.summary);
    }
  };

  const handleTransferStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferForm.productId || !transferForm.fromBranchId || !transferForm.toBranchId) {
      setTransferError({
        summary: t("Select item and both branches", "सामान व दोनों ब्रांच चुनें"),
        details: [{ field: "productId", message: t("Select item and branches", "सामान और ब्रांच चुनें") }],
        fieldErrors: {}
      });
      return;
    }
    setTransferError(null);
    try {
      await commerceService.transferStock({
        fromBranchId: transferForm.fromBranchId,
        toBranchId: transferForm.toBranchId,
        productId: transferForm.productId,
        quantityMilli: Math.round(Number(transferForm.quantity) * 1000),
        notes: transferForm.notes || undefined
      });
      setTransferOpen(false);
      toast.success(t("Stock shifted between branches", "स्टॉक दूसरी ब्रांच में भेजा गया"));
      void loadData();
    } catch (err) {
      const parsed = parseFormErrorState(err);
      setTransferError(parsed);
      toast.error(parsed.summary);
    }
  };

  const handleArchiveProduct = async (id: string) => {
    try {
      await commerceService.archiveProduct(id);
      toast.success(t("Item removed from active list", "सामान सूची से हटाया गया"));
      void loadData();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const handleUpdateItemPhoto = async (urls: string[]) => {
    if (!photoEditTarget) return;
    try {
      const nextUrl = urls[0] ?? "";
      await commerceService.updateProduct(photoEditTarget._id, { imageUrl: nextUrl });
      setPhotoEditTarget(null);
      toast.success(t("Item photo updated!", "सामान की फोटो अपडेट हो गई!"));
      void loadData();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  return (
    <div className="space-y-5">
      <OdooControlPanel
        title={t("Items & Stock", "सामान और स्टॉक")}
        subtitle={t(
          "Add items with photos, update stock with + / -, and switch Kanban or List view.",
          "फोटो के साथ सामान जोड़ें, + / - से गिनती बदलें और व्यू चुनें।"
        )}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("Search item or barcode...", "नाम या कोड से खोजें...")}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 rounded-xl"
              onClick={() => setCatOpen(true)}
            >
              <FolderPlus className="mr-1.5 h-4 w-4" />
              {t("Group", "श्रेणी")}
            </Button>
            {branches.length > 1 ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 rounded-xl"
                onClick={() => setTransferOpen(true)}
              >
                <ArrowLeftRight className="mr-1.5 h-4 w-4" />
                {t("Transfer", "भेजें")}
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              className="h-9 rounded-xl px-4 font-semibold"
              onClick={() => setProductOpen(true)}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              {t("New", "नया जोड़ें")}
            </Button>
          </div>
        }
      />

      <Tabs defaultValue="products" className="space-y-4">
        <TabsList className="grid h-11 w-full max-w-md grid-cols-3 rounded-full p-1">
          <TabsTrigger value="products" className="rounded-full text-xs font-semibold">
            {t("All Items", "सभी सामान")} ({products.length})
          </TabsTrigger>
          <TabsTrigger value="low-stock" className="rounded-full text-xs font-semibold">
            {t("Low Stock", "कम स्टॉक")} ({lowStock.length})
          </TabsTrigger>
          <TabsTrigger value="movements" className="rounded-full text-xs font-semibold">
            {t("History", "इतिहास")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="products" className="space-y-3">
          {loading ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Skeleton className="h-28 rounded-2xl" />
              <Skeleton className="h-28 rounded-2xl" />
            </div>
          ) : products.length === 0 ? (
            <Card className="rounded-2xl border p-8 text-center">
              <Package className="mx-auto h-10 w-10 text-muted-foreground" />
              <p className="mt-3 text-base font-bold">
                {t("No items added yet", "अभी कोई सामान नहीं जोड़ा है")}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t(
                  "Add your first item with price and quantity to start billing.",
                  "बिल बनाने के लिए अपना पहला सामान और दाम जोड़ें।"
                )}
              </p>
              <Button className="mt-4 h-11 rounded-2xl px-6" onClick={() => setProductOpen(true)}>
                <Plus className="mr-1.5 h-4 w-4" />
                {t("Add First Item", "पहला सामान जोड़ें")}
              </Button>
            </Card>
          ) : viewMode === "list" ? (
            <Card className="overflow-hidden rounded-2xl border">
              <div className="divide-y">
                {products.map((p) => {
                  const qty = (p.totalStockMilli ?? 0) / 1000;
                  const low = (p.totalStockMilli ?? 0) <= p.minStockMilli;
                  return (
                    <div
                      key={p._id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-muted/30"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setPhotoEditTarget(p)}
                          title={t("Click to capture or upload photo", "फोटो खींचने या बदलने के लिए दबाएं")}
                          className="relative shrink-0 rounded-xl transition hover:opacity-85"
                        >
                          {p.imageUrl ? (
                            <img
                              src={resolveAssetUrl(p.imageUrl)}
                              alt={p.name}
                              className="h-10 w-10 rounded-xl border object-cover"
                            />
                          ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                              <Camera className="h-4 w-4" />
                            </div>
                          )}
                        </button>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold">{p.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatPaiseToInr(p.sellingPricePaise)} / {p.unit} • GST{" "}
                            {formatBpsToPercent(p.gstRateBps)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={low ? "destructive" : "success"} className="rounded-full">
                          {qty} {p.unit}
                        </Badge>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 rounded-lg px-2"
                          onClick={() => void handleQuickAdjust(p._id, "OUT", 1)}
                        >
                          -1
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 rounded-lg px-2"
                          onClick={() => void handleQuickAdjust(p._id, "IN", 1)}
                        >
                          +1
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-destructive"
                          onClick={() => void handleArchiveProduct(p._id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {products.map((p) => {
                const qty = (p.totalStockMilli ?? 0) / 1000;
                const low = (p.totalStockMilli ?? 0) <= p.minStockMilli;
                return (
                  <Card
                    key={p._id}
                    className={`overflow-hidden rounded-3xl border-2 transition-all ${
                      low
                        ? "border-amber-300 bg-amber-50/40 dark:border-amber-900 dark:bg-amber-950/20"
                        : "border-border bg-card"
                    }`}
                  >
                    <CardContent className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setPhotoEditTarget(p)}
                            title={t("Click to capture or upload photo", "फोटो खींचने या बदलने के लिए दबाएं")}
                            className="group relative shrink-0 rounded-2xl transition hover:scale-105"
                          >
                            {p.imageUrl ? (
                              <img
                                src={resolveAssetUrl(p.imageUrl)}
                                alt={p.name}
                                className="h-14 w-14 rounded-2xl border object-cover shadow-xs"
                              />
                            ) : (
                              <div className="flex h-14 w-14 flex-col items-center justify-center rounded-2xl border border-dashed border-amber-400 bg-amber-100/80 text-amber-700">
                                <Camera className="h-5 w-5" />
                              </div>
                            )}
                            <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border bg-card text-primary shadow-sm">
                              <Camera className="h-3 w-3" />
                            </span>
                          </button>
                          <div className="min-w-0">
                            <p className="truncate text-base font-bold">{p.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {t("Sell", "बिक्री")}: <strong>{formatPaiseToInr(p.sellingPricePaise)}</strong> / {p.unit}
                              {" • "}GST {formatBpsToPercent(p.gstRateBps)}
                            </p>
                          </div>
                        </div>
                        <Badge variant={low ? "destructive" : "success"} className="shrink-0 rounded-full">
                          {qty} {p.unit}
                        </Badge>
                      </div>

                      <div className="flex items-center justify-between border-t pt-2.5">
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-9 rounded-xl px-2.5"
                            onClick={() => void handleQuickAdjust(p._id, "OUT", 1)}
                            aria-label="Reduce 1"
                          >
                            <Minus className="h-3.5 w-3.5" />
                            <span className="ml-1 text-xs">1</span>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-9 rounded-xl px-2.5"
                            onClick={() => void handleQuickAdjust(p._id, "IN", 1)}
                            aria-label="Add 1"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span className="ml-1 text-xs">1</span>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-9 rounded-xl text-xs"
                            onClick={() => {
                              setAdjustForm((prev) => ({ ...prev, productId: p._id }));
                              setAdjustOpen(true);
                            }}
                          >
                            <SlidersHorizontal className="mr-1 h-3.5 w-3.5" />
                            {t("Edit Qty", "गिनती")}
                          </Button>
                        </div>

                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-9 w-9 text-destructive"
                          onClick={() => void handleArchiveProduct(p._id)}
                          aria-label="Remove item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="low-stock" className="space-y-3">
          {lowStock.length === 0 ? (
            <Card className="rounded-2xl border p-8 text-center text-sm text-muted-foreground">
              {t("Everything is well stocked right now!", "सभी सामान पर्याप्त मात्रा में हैं!")}
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {lowStock.map((item) => (
                <Card key={item.productId} className="rounded-2xl border border-amber-500/40 bg-amber-500/5">
                  <CardContent className="flex items-center justify-between p-4">
                    <div className="flex items-center gap-3">
                      <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
                      <div>
                        <p className="text-sm font-bold">{item.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {t("Left", "बचा")}: {item.currentStockMilli / 1000} {item.unit} •{" "}
                          {t("Min needed", "कम से कम")}: {item.minStockMilli / 1000}
                        </p>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      className="h-9 rounded-xl"
                      onClick={() => {
                        setAdjustForm((prev) => ({
                          ...prev,
                          productId: item.productId,
                          direction: "IN",
                          quantity: "10"
                        }));
                        setAdjustOpen(true);
                      }}
                    >
                      + {t("Refill", "भरें")}
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="movements" className="space-y-2.5">
          {movements.length === 0 ? (
            <Card className="rounded-2xl border p-8 text-center text-sm text-muted-foreground">
              {t("No stock changes recorded yet.", "स्टॉक बदलाव का कोई रिकॉर्ड नहीं है।")}
            </Card>
          ) : (
            movements.map((m) => (
              <Card key={m._id} className="rounded-2xl border">
                <CardContent className="flex items-center justify-between p-4 text-sm">
                  <div>
                    <p className="font-semibold">{m.productId?.name ?? "Item"}</p>
                    <p className="text-xs text-muted-foreground">
                      {m.movementType} • {formatDate(m.createdAt)}
                      {m.notes ? ` • ${m.notes}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p
                      className={`font-bold ${
                        m.quantityDeltaMilli >= 0 ? "text-emerald-600" : "text-destructive"
                      }`}
                    >
                      {m.quantityDeltaMilli >= 0 ? "+" : ""}
                      {m.quantityDeltaMilli / 1000} {m.productId?.unit ?? ""}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {t("Now", "अब")}: {m.balanceAfterMilli / 1000}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>

      {/* Simple Add Product Dialog */}
      <Dialog open={productOpen} onOpenChange={setProductOpen}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto rounded-3xl">
          <DialogHeader>
            <DialogTitle>{t("Add New Item", "नया सामान जोड़ें")}</DialogTitle>
            <DialogDescription>
              {t(
                "Enter item name, rate and opening quantity. Other fields are optional.",
                "सिर्फ नाम, भाव और गिनती लिखें। बाकी जानकारी वैकल्पिक है।"
              )}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateProduct} noValidate className="space-y-4">
            <FormErrorBanner error={productError} titleEn="Could not save item" titleHi="सामान सेव नहीं हो सका" />
            <div className="space-y-1.5">
              <Label className="font-semibold">{t("Item Name *", "सामान का नाम *")}</Label>
              <Input
                aria-invalid={Boolean(productError?.fieldErrors.name)}
                className={`h-11 rounded-xl ${productError?.fieldErrors.name ? "border-destructive" : ""}`}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={t("e.g., Cotton Saree / Basmati Rice", "उदा. कॉटन साड़ी / चावल")}
                required
              />
              <FieldError message={productError?.fieldErrors.name} />
            </div>

            <PhotoUploadPicker
              entityType="PRODUCT"
              value={form.imageUrl ? [form.imageUrl] : []}
              onChange={(urls) => setForm({ ...form, imageUrl: urls[0] ?? "" })}
              labelEn="Item Photo (Optional)"
              labelHi="सामान की फोटो (वैकल्पिक)"
            />

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="font-semibold">{t("Selling Price (₹) *", "बिक्री भाव (₹) *")}</Label>
                <Input
                  aria-invalid={Boolean(productError?.fieldErrors.sellingPrice)}
                  className={`h-11 rounded-xl ${productError?.fieldErrors.sellingPrice ? "border-destructive" : ""}`}
                  value={form.sellingPrice}
                  onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
                  required
                />
                <FieldError message={productError?.fieldErrors.sellingPrice} />
              </div>

              <div className="space-y-1.5">
                <Label className="font-semibold">{t("Buying Cost (₹)", "खरीद भाव (₹)")}</Label>
                <Input
                  className="h-11 rounded-xl"
                  value={form.purchasePrice}
                  onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="font-semibold">{t("Stock Quantity", "मौजूदा गिनती")}</Label>
                <Input
                  className="h-11 rounded-xl"
                  value={form.openingStock}
                  onChange={(e) => setForm({ ...form, openingStock: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="font-semibold">{t("Unit", "इकाई")}</Label>
                <Select value={form.unit} onValueChange={(v) => setForm({ ...form, unit: v })}>
                  <SelectTrigger className="h-11 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {UNITS.map((u) => (
                      <SelectItem key={u} value={u}>
                        {u}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Collapsible Optional & Industry Specific Fields */}
            <div className="rounded-2xl border bg-muted/25 p-3">
              <button
                type="button"
                onClick={() => setShowExtraFields((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-semibold text-muted-foreground"
              >
                <span>
                  {t(
                    "More Details (GST, Wholesale Rate, Barcode, Batch)",
                    "अतिरिक्त जानकारी (GST, होलसेल भाव, बैच, एक्सपायरी)"
                  )}
                </span>
                {showExtraFields ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>

              {showExtraFields ? (
                <div className="mt-3 grid grid-cols-2 gap-3 border-t pt-3">
                  <div className="space-y-1">
                    <Label className="text-xs">{t("Item Code / SKU (Opt.)", "आइटम कोड")}</Label>
                    <Input
                      value={form.sku}
                      onChange={(e) => setForm({ ...form, sku: e.target.value })}
                      placeholder={t("Auto generated", "अपने आप बनेगा")}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">{t("Category", "श्रेणी")}</Label>
                    <Select
                      value={form.categoryId || "NONE"}
                      onValueChange={(v) => setForm({ ...form, categoryId: v === "NONE" ? "" : v })}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="NONE">{t("Uncategorized", "बिना श्रेणी")}</SelectItem>
                        {categories.map((c) => (
                          <SelectItem key={c._id} value={c._id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">{t("Wholesale Rate (₹)", "होलसेल भाव (₹)")}</Label>
                    <Input
                      value={form.wholesalePrice}
                      onChange={(e) => setForm({ ...form, wholesalePrice: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">GST (%)</Label>
                    <Input
                      value={form.gstRatePercent}
                      onChange={(e) => setForm({ ...form, gstRatePercent: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">{t("Alert when below", "कम स्टॉक सीमा")}</Label>
                    <Input
                      value={form.minStock}
                      onChange={(e) => setForm({ ...form, minStock: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">HSN Code / Barcode</Label>
                    <Input
                      value={form.hsnCode}
                      onChange={(e) => setForm({ ...form, hsnCode: e.target.value })}
                    />
                  </div>

                  {businessType === "TEXTILE" ? (
                    <>
                      <Input
                        placeholder={t("Size (M / L / Free)", "साइज")}
                        value={form.size}
                        onChange={(e) => setForm({ ...form, size: e.target.value })}
                      />
                      <Input
                        placeholder={t("Color / Fabric", "रंग / कपड़ा")}
                        value={form.color}
                        onChange={(e) => setForm({ ...form, color: e.target.value })}
                      />
                    </>
                  ) : null}

                  {businessType === "GROCERY" || businessType === "MEDICAL" ? (
                    <>
                      <Input
                        placeholder={t("Batch Number", "बैच नंबर")}
                        value={form.batchNumber}
                        onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
                      />
                      <Input
                        type="date"
                        value={form.expiryDate}
                        onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                      />
                    </>
                  ) : null}

                  {businessType === "MOBILE" || businessType === "ELECTRICAL" ? (
                    <>
                      <Input
                        placeholder="IMEI / Serial"
                        value={form.imei}
                        onChange={(e) => setForm({ ...form, imei: e.target.value })}
                      />
                      <Input
                        placeholder={t("Warranty (Months)", "वारंटी (महीने)")}
                        value={form.warrantyMonths}
                        onChange={(e) => setForm({ ...form, warrantyMonths: e.target.value })}
                      />
                    </>
                  ) : null}

                  {businessType === "MEDICAL" ? (
                    <div className="col-span-2 flex items-center gap-2 pt-1">
                      <Checkbox
                        id="rxReq"
                        checked={form.isPrescriptionRequired}
                        onCheckedChange={(v) =>
                          setForm({ ...form, isPrescriptionRequired: Boolean(v) })
                        }
                      />
                      <Label htmlFor="rxReq" className="text-xs">
                        {t("Prescription needed (Schedule H)", "डॉक्टर का पर्चा ज़रूरी है")}
                      </Label>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            <Button type="submit" className="h-12 w-full rounded-2xl text-base font-bold">
              {t("Save Item", "सामान सेव करें")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Category Dialog */}
      <Dialog open={catOpen} onOpenChange={setCatOpen}>
        <DialogContent className="max-w-sm rounded-3xl">
          <DialogHeader>
            <DialogTitle>{t("Add Item Group", "नई श्रेणी बनाएं")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateCategory} noValidate className="space-y-4">
            <FormErrorBanner error={categoryError} titleEn="Could not add group" titleHi="श्रेणी नहीं बन सकी" />
            <div>
              <Input
                aria-invalid={Boolean(categoryError?.fieldErrors.name)}
                className="h-11 rounded-xl"
                placeholder={t("e.g., Sarees, Cold Drinks, Pipes", "उदा. साड़ी, किराना, पाइप")}
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                required
              />
              <FieldError message={categoryError?.fieldErrors.name} />
            </div>
            <Button type="submit" className="h-11 w-full rounded-2xl">
              {t("Save Group", "सेव करें")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Adjust Stock Dialog */}
      <Dialog open={adjustOpen} onOpenChange={setAdjustOpen}>
        <DialogContent className="max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle>{t("Update Item Stock", "स्टॉक की गिनती बदलें")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAdjustStock} noValidate className="space-y-3">
            <FormErrorBanner error={adjustError} titleEn="Could not adjust stock" titleHi="स्टॉक अपडेट नहीं हुआ" />
            <div>
              <Select
                value={adjustForm.productId}
                onValueChange={(v) => setAdjustForm({ ...adjustForm, productId: v })}
              >
                <SelectTrigger className="h-11 rounded-xl">
                  <SelectValue placeholder={t("Select item", "सामान चुनें")} />
                </SelectTrigger>
                <SelectContent>
                  {products.map((p) => (
                    <SelectItem key={p._id} value={p._id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError message={adjustError?.fieldErrors.productId} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setAdjustForm({ ...adjustForm, direction: "IN" })}
                className={`h-11 rounded-xl border text-sm font-bold ${
                  adjustForm.direction === "IN"
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-background"
                }`}
              >
                + {t("Add Stock", "स्टॉक जोड़ें")}
              </button>
              <button
                type="button"
                onClick={() => setAdjustForm({ ...adjustForm, direction: "OUT" })}
                className={`h-11 rounded-xl border text-sm font-bold ${
                  adjustForm.direction === "OUT"
                    ? "border-destructive bg-destructive text-white"
                    : "bg-background"
                }`}
              >
                - {t("Reduce Stock", "स्टॉक घटाएं")}
              </button>
            </div>

            <Input
              className="h-11 rounded-xl"
              placeholder={t("Quantity", "मात्रा")}
              value={adjustForm.quantity}
              onChange={(e) => setAdjustForm({ ...adjustForm, quantity: e.target.value })}
              required
            />
            <Input
              className="h-11 rounded-xl"
              placeholder={t("Reason (optional)", "कारण (वैकल्पिक)")}
              value={adjustForm.notes}
              onChange={(e) => setAdjustForm({ ...adjustForm, notes: e.target.value })}
            />
            <Button type="submit" className="h-11 w-full rounded-2xl">
              {t("Save Change", "बदलाव सेव करें")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Branch Transfer Dialog */}
      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent className="max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle>{t("Send Stock to Another Branch", "दूसरी ब्रांच में माल भेजें")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleTransferStock} noValidate className="space-y-3">
            <FormErrorBanner error={transferError} titleEn="Could not transfer stock" titleHi="स्टॉक ट्रांसफर नहीं हुआ" />
            <Select
              value={transferForm.productId}
              onValueChange={(v) => setTransferForm({ ...transferForm, productId: v })}
            >
              <SelectTrigger className="h-11 rounded-xl">
                <SelectValue placeholder={t("Select item", "सामान चुनें")} />
              </SelectTrigger>
              <SelectContent>
                {products.map((p) => (
                  <SelectItem key={p._id} value={p._id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="grid grid-cols-2 gap-3">
              <Select
                value={transferForm.fromBranchId}
                onValueChange={(v) => setTransferForm({ ...transferForm, fromBranchId: v })}
              >
                <SelectTrigger className="h-11 rounded-xl">
                  <SelectValue placeholder="From" />
                </SelectTrigger>
                <SelectContent>
                  {branches.map((b) => {
                    const bid = b.id ?? b._id ?? "";
                    return (
                      <SelectItem key={bid} value={bid}>
                        {b.name}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              <Select
                value={transferForm.toBranchId}
                onValueChange={(v) => setTransferForm({ ...transferForm, toBranchId: v })}
              >
                <SelectTrigger className="h-11 rounded-xl">
                  <SelectValue placeholder="To" />
                </SelectTrigger>
                <SelectContent>
                  {branches.map((b) => {
                    const bid = b.id ?? b._id ?? "";
                    return (
                      <SelectItem key={bid} value={bid}>
                        {b.name}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
            <Input
              className="h-11 rounded-xl"
              placeholder={t("Quantity", "मात्रा")}
              value={transferForm.quantity}
              onChange={(e) => setTransferForm({ ...transferForm, quantity: e.target.value })}
              required
            />
            <Button type="submit" className="h-11 w-full rounded-2xl">
              {t("Transfer Now", "अभी भेजें")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Quick Add / Capture Photo Dialog on Existing Item */}
      <Dialog open={photoEditTarget !== null} onOpenChange={(o) => !o && setPhotoEditTarget(null)}>
        <DialogContent className="max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle>
              {photoEditTarget?.name ?? t("Item Photo", "सामान की फोटो")}
            </DialogTitle>
            <DialogDescription>
              {t(
                "Capture with camera or choose an image from files.",
                "कैमरे से फोटो खींचें या फ़ाइल से चुनें।"
              )}
            </DialogDescription>
          </DialogHeader>
          {photoEditTarget ? (
            <PhotoUploadPicker
              entityType="PRODUCT"
              value={photoEditTarget.imageUrl ? [photoEditTarget.imageUrl] : []}
              onChange={(urls) => void handleUpdateItemPhoto(urls)}
              labelEn="Camera or Upload Item Photo"
              labelHi="कैमरा फोटो या अपलोड करें"
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
