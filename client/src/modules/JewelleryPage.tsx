import { useCallback, useEffect, useState } from "react";
import { Gem, IndianRupee, MessageCircle, Plus, Share2 } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { PhotoUploadPicker } from "@/components/common/PhotoUploadPicker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { extractApiError } from "@/services/apiClient";
import { industryService } from "@/services/industryService";
import { resolveAssetUrl } from "@/utils/cdn";
import { formatDate, formatMgToGrams, formatPaiseToInr, parseRupeesToPaise } from "@/utils/formatters";

export function JewelleryPage() {
  const { activeBusinessId } = useAuth();
  const { t } = useLanguage();
  const [rates, setRates] = useState<Awaited<ReturnType<typeof industryService.listMetalRates>>>([]);
  const [items, setItems] = useState<Awaited<ReturnType<typeof industryService.listJewelleryItems>>>([]);
  const [catalogues, setCatalogues] = useState<Awaited<ReturnType<typeof industryService.listCatalogues>>>([]);

  const [rateOpen, setRateOpen] = useState(false);
  const [itemOpen, setItemOpen] = useState(false);
  const [catOpen, setCatOpen] = useState(false);

  const [rateForm, setRateForm] = useState({ metalType: "GOLD", purity: "22K", ratePerGram: "7200" });
  const [itemForm, setItemForm] = useState({
    name: "",
    metalType: "GOLD",
    purity: "22K",
    grossWeightGrams: "10.5",
    stoneWeightGrams: "0.5",
    makingChargePerGram: "500",
    wastagePercent: "5",
    huid: "",
    photos: [] as string[]
  });
  const [catForm, setCatForm] = useState({ title: "", description: "", itemIds: [] as string[] });

  const loadData = useCallback(async () => {
    if (!activeBusinessId) return;
    try {
      const [rateList, itemList, catList] = await Promise.all([
        industryService.listMetalRates(),
        industryService.listJewelleryItems(),
        industryService.listCatalogues()
      ]);
      setRates(rateList);
      setItems(itemList);
      setCatalogues(catList);
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  }, [activeBusinessId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveRate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await industryService.createMetalRate({
        metalType: rateForm.metalType,
        purity: rateForm.purity,
        ratePerGramPaise: parseRupeesToPaise(rateForm.ratePerGram)
      });
      setRateOpen(false);
      toast.success(t("Today's rate updated!", "आज का भाव अपडेट हो गया!"));
      void loadData();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await industryService.createJewelleryItem({
        name: itemForm.name,
        metalType: itemForm.metalType,
        purity: itemForm.purity,
        grossWeightMg: Math.round(Number(itemForm.grossWeightGrams) * 1000),
        stoneWeightMg: Math.round(Number(itemForm.stoneWeightGrams || 0) * 1000),
        makingChargeType: "PER_GRAM",
        makingChargeValue: parseRupeesToPaise(itemForm.makingChargePerGram || 0),
        wastageBps: Math.round(Number(itemForm.wastagePercent || 0) * 100),
        huid: itemForm.huid || undefined,
        photos: itemForm.photos
      });
      setItemOpen(false);
      setItemForm((p) => ({ ...p, name: "", huid: "", photos: [] }));
      toast.success(t("Ornament added!", "गहना स्टॉक में जुड़ गया!"));
      void loadData();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const handleCreateCatalogue = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await industryService.createCatalogue(catForm);
      setCatOpen(false);
      setCatForm({ title: "", description: "", itemIds: [] });
      toast.success(t("Catalogue ready to share!", "कैटलॉग भेजने के लिए तैयार है!"), {
        description: `/catalogue/${res.catalogue.slug}`
      });
      void loadData();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            {t("Jewellery & Gold Rates", "ज्वेलरी और सोने का भाव")}
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {t(
              "Set daily gold/silver rate, weigh ornaments & share WhatsApp catalogues.",
              "रोज़ का सोना-चांदी भाव सेट करें और व्हाट्सऐप पर डिज़ाइन भेजें।"
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-10 rounded-full"
            onClick={() => setRateOpen(true)}
          >
            <IndianRupee className="mr-1.5 h-4 w-4" />
            {t("Today Rate", "आज का भाव")}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-10 rounded-full"
            onClick={() => setCatOpen(true)}
          >
            <Share2 className="mr-1.5 h-4 w-4" />
            {t("Share Catalogue", "कैटलॉग बनाएं")}
          </Button>
          <Button
            type="button"
            className="h-10 rounded-full px-4 font-semibold"
            onClick={() => setItemOpen(true)}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            {t("Add Jewellery", "गहना जोड़ें")}
          </Button>
        </div>
      </div>

      {/* Live Daily Metal Rate Banner */}
      <Card className="rounded-2xl border bg-secondary/50">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex flex-wrap items-center gap-3">
            {rates.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                {t("No gold rate added yet — tap Today Rate to auto-calculate prices.", "आज का भाव सेट करें ताकि कीमत अपने आप निकले।")}
              </p>
            ) : (
              rates.slice(0, 4).map((r) => (
                <div key={r._id} className="rounded-xl border bg-card px-3 py-2 text-xs">
                  <span className="font-semibold">{r.metalType} {r.purity}: </span>
                  <span className="font-bold text-primary">{formatPaiseToInr(r.ratePerGramPaise)} /g</span>
                </div>
              ))
            )}
          </div>
          <Button type="button" size="sm" variant="outline" className="h-9 rounded-full" onClick={() => setRateOpen(true)}>
            {t("Update Rate", "भाव बदलें")}
          </Button>
        </CardContent>
      </Card>

      <Tabs defaultValue="items" className="space-y-4">
        <TabsList className="grid h-11 w-full max-w-md grid-cols-3 rounded-full p-1">
          <TabsTrigger value="items" className="rounded-full text-xs font-semibold">
            {t("Ornaments", "गहने")} ({items.length})
          </TabsTrigger>
          <TabsTrigger value="rates" className="rounded-full text-xs font-semibold">
            {t("Gold Rates", "भाव इतिहास")} ({rates.length})
          </TabsTrigger>
          <TabsTrigger value="catalogues" className="rounded-full text-xs font-semibold">
            {t("Catalogues", "कैटलॉग")} ({catalogues.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="items" className="space-y-3">
          {items.length === 0 ? (
            <Card className="rounded-2xl border p-8 text-center">
              <Gem className="mx-auto h-10 w-10 text-muted-foreground" />
              <p className="mt-3 text-base font-bold">
                {t("No ornaments added yet", "अभी कोई गहना नहीं जुड़ा है")}
              </p>
              <Button className="mt-4 h-11 rounded-2xl px-6" onClick={() => setItemOpen(true)}>
                <Plus className="mr-1.5 h-4 w-4" />
                {t("Add First Ornament", "पहला गहना जोड़ें")}
              </Button>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {items.map((item) => (
                <Card key={item._id} className="rounded-2xl border">
                  <CardContent className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {item.photos?.[0] ? (
                          <img
                            src={resolveAssetUrl(item.photos[0])}
                            alt={item.name}
                            className="h-14 w-14 shrink-0 rounded-2xl border object-cover"
                          />
                        ) : (
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
                            <Gem className="h-6 w-6" />
                          </div>
                        )}
                        <div>
                          <p className="text-base font-bold">{item.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {t("Net Weight", "शुद्ध वजन")}: <strong>{formatMgToGrams(item.netWeightMg)}</strong> •{" "}
                            {t("Gross", "कुल")}: {formatMgToGrams(item.grossWeightMg)}
                          </p>
                        </div>
                      </div>
                      <Badge variant="secondary" className="rounded-full">
                        {item.metalType} {item.purity}
                      </Badge>
                    </div>

                    <div className="flex items-center justify-between border-t pt-2.5 text-xs">
                      <span className="text-muted-foreground">
                        {item.huid ? `HUID: ${item.huid}` : item.itemCode}
                      </span>
                      {item.valuation ? (
                        <span className="text-base font-extrabold text-primary">
                          {formatPaiseToInr(item.valuation.totalIndicativePaise)}
                        </span>
                      ) : (
                        <span className="text-amber-600">{t("Set rate first", "भाव सेट करें")}</span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="rates" className="space-y-2.5">
          {rates.map((r) => (
            <Card key={r._id} className="rounded-2xl border">
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-bold">
                    {r.metalType} {r.purity}
                  </p>
                  <p className="text-xs text-muted-foreground">{formatDate(r.effectiveDate)}</p>
                </div>
                <p className="text-lg font-extrabold text-primary">
                  {formatPaiseToInr(r.ratePerGramPaise)} / g
                </p>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="catalogues">
          <div className="grid gap-3 sm:grid-cols-2">
            {catalogues.map((cat) => {
              const publicPath = `/catalogue/${cat.slug}`;
              const waUrl = `https://wa.me/?text=${encodeURIComponent(
                `Browse ${cat.title}: ${window.location.origin}${publicPath}`
              )}`;
              return (
                <Card key={cat._id} className="rounded-2xl border">
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Gem className="h-4 w-4 text-primary" />
                      {cat.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    <p className="text-muted-foreground">
                      {cat.itemIds.length} {t("ornament(s)", "गहने")}
                    </p>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" className="h-9 flex-1 rounded-xl" asChild>
                        <Link to={publicPath}>{t("Preview", "देखें")}</Link>
                      </Button>
                      <Button size="sm" className="h-9 flex-1 rounded-xl gap-1.5" asChild>
                        <a href={waUrl} target="_blank" rel="noreferrer">
                          <MessageCircle className="h-4 w-4" />
                          WhatsApp
                        </a>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>

      {/* Update Rate Dialog */}
      <Dialog open={rateOpen} onOpenChange={setRateOpen}>
        <DialogContent className="max-w-sm rounded-3xl">
          <DialogHeader>
            <DialogTitle>{t("Today's Gold / Silver Rate", "आज का सोना / चांदी भाव")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveRate} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>{t("Metal", "धातु")}</Label>
                <Select
                  value={rateForm.metalType}
                  onValueChange={(v) => setRateForm({ ...rateForm, metalType: v })}
                >
                  <SelectTrigger className="h-11 rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GOLD">{t("Gold", "सोना")}</SelectItem>
                    <SelectItem value="SILVER">{t("Silver", "चांदी")}</SelectItem>
                    <SelectItem value="PLATINUM">Platinum</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>{t("Purity", "कैरेट")}</Label>
                <Select
                  value={rateForm.purity}
                  onValueChange={(v) => setRateForm({ ...rateForm, purity: v })}
                >
                  <SelectTrigger className="h-11 rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="24K">24K</SelectItem>
                    <SelectItem value="22K">22K</SelectItem>
                    <SelectItem value="18K">18K</SelectItem>
                    <SelectItem value="999">999 Silver</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="font-semibold">{t("Price per Gram (₹)", "प्रति ग्राम भाव (₹)")}</Label>
              <Input
                className="h-12 rounded-xl text-lg font-bold"
                value={rateForm.ratePerGram}
                onChange={(e) => setRateForm({ ...rateForm, ratePerGram: e.target.value })}
                required
              />
            </div>
            <Button type="submit" className="h-12 w-full rounded-2xl text-base font-bold">
              {t("Save Rate", "भाव सेव करें")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Jewellery Item Dialog */}
      <Dialog open={itemOpen} onOpenChange={setItemOpen}>
        <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto rounded-3xl">
          <DialogHeader>
            <DialogTitle>{t("Add Jewellery Item", "नया गहना जोड़ें")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveItem} className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2">
              <Label className="font-semibold">{t("Ornament Name *", "गहने का नाम *")}</Label>
              <Input
                className="h-11 rounded-xl"
                value={itemForm.name}
                onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                placeholder={t("e.g., Gold Ring / Mangalsutra", "उदा. सोने की अंगूठी / मंगलसूत्र")}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>{t("Metal", "धातु")}</Label>
              <Select
                value={itemForm.metalType}
                onValueChange={(v) => setItemForm({ ...itemForm, metalType: v })}
              >
                <SelectTrigger className="h-11 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="GOLD">{t("Gold", "सोना")}</SelectItem>
                  <SelectItem value="SILVER">{t("Silver", "चांदी")}</SelectItem>
                  <SelectItem value="DIAMOND">Diamond</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>{t("Purity", "कैरेट")}</Label>
              <Select
                value={itemForm.purity}
                onValueChange={(v) => setItemForm({ ...itemForm, purity: v })}
              >
                <SelectTrigger className="h-11 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="24K">24K</SelectItem>
                  <SelectItem value="22K">22K</SelectItem>
                  <SelectItem value="18K">18K</SelectItem>
                  <SelectItem value="999">999</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>{t("Total Weight (g)", "कुल वजन (ग्राम)")}</Label>
              <Input
                className="h-11 rounded-xl"
                value={itemForm.grossWeightGrams}
                onChange={(e) => setItemForm({ ...itemForm, grossWeightGrams: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>{t("Stone / Bead (g)", "नग वजन (ग्राम)")}</Label>
              <Input
                className="h-11 rounded-xl"
                value={itemForm.stoneWeightGrams}
                onChange={(e) => setItemForm({ ...itemForm, stoneWeightGrams: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>{t("Making / g (₹)", "मेकिंग / ग्राम (₹)")}</Label>
              <Input
                className="h-11 rounded-xl"
                value={itemForm.makingChargePerGram}
                onChange={(e) => setItemForm({ ...itemForm, makingChargePerGram: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>{t("Wastage (%)", "छीजत (%)")}</Label>
              <Input
                className="h-11 rounded-xl"
                value={itemForm.wastagePercent}
                onChange={(e) => setItemForm({ ...itemForm, wastagePercent: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <PhotoUploadPicker
                multiple
                entityType="JEWELLERY"
                value={itemForm.photos}
                onChange={(urls) => setItemForm({ ...itemForm, photos: urls })}
                labelEn="Ornament Photo (Optional)"
                labelHi="गहने की फोटो जोड़ें"
              />
            </div>
            <Button type="submit" className="h-12 rounded-2xl text-base font-bold sm:col-span-2">
              {t("Save Jewellery", "गहना सेव करें")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create Catalogue Dialog */}
      <Dialog open={catOpen} onOpenChange={setCatOpen}>
        <DialogContent className="max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle>{t("Make WhatsApp Jewellery Catalogue", "व्हाट्सऐप कैटलॉग बनाएं")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateCatalogue} className="space-y-4">
            <div className="space-y-1">
              <Label className="font-semibold">{t("Catalogue Name *", "कैटलॉग का नाम *")}</Label>
              <Input
                className="h-11 rounded-xl"
                value={catForm.title}
                onChange={(e) => setCatForm({ ...catForm, title: e.target.value })}
                placeholder={t("e.g., Festive Necklace Collection", "उदा. दिवाली विशेष डिज़ाइन")}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>{t("Pick Ornaments", "गहने चुनें")}</Label>
              <div className="max-h-48 space-y-2 overflow-y-auto rounded-2xl border p-3">
                {items.map((item) => {
                  const checked = catForm.itemIds.includes(item._id);
                  return (
                    <label key={item._id} className="flex cursor-pointer items-center gap-2.5 text-sm">
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(v) =>
                          setCatForm((prev) => ({
                            ...prev,
                            itemIds: v
                              ? [...prev.itemIds, item._id]
                              : prev.itemIds.filter((id) => id !== item._id)
                          }))
                        }
                      />
                      <span>
                        {item.name} ({item.purity})
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
            <Button
              type="submit"
              className="h-12 w-full rounded-2xl text-base font-bold"
              disabled={catForm.itemIds.length === 0}
            >
              {t("Publish & Share Link", "कैटलॉग तैयार करें")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
