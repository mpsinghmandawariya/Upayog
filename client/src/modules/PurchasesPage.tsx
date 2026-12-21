import { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { DataTable } from "@/components/common/DataTable";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { extractApiError } from "@/services/apiClient";
import {
  commerceService,
  type PartyRecord,
  type ProductRecord,
  type PurchaseRecord
} from "@/services/commerceService";
import { formatDateTime, formatPaiseToInr, parseRupeesToPaise } from "@/utils/formatters";

export function PurchasesPage() {
  const { activeBusinessId } = useAuth();
  const [purchases, setPurchases] = useState<PurchaseRecord[]>([]);
  const [suppliers, setSuppliers] = useState<PartyRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [open, setOpen] = useState(false);

  const [form, setForm] = useState({
    supplierId: "",
    supplierInvoiceNumber: "",
    productId: "",
    quantity: "10",
    paidAmount: "0",
    paymentMode: "BANK_TRANSFER"
  });

  const loadData = useCallback(async () => {
    if (!activeBusinessId) return;
    try {
      const [pur, sup, prods] = await Promise.all([
        commerceService.listPurchases(),
        commerceService.listSuppliers(),
        commerceService.listProducts()
      ]);
      setPurchases(pur);
      setSuppliers(sup);
      setProducts(prods);
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  }, [activeBusinessId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRecordPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await commerceService.createPurchase({
        supplierId: form.supplierId,
        supplierInvoiceNumber: form.supplierInvoiceNumber || undefined,
        items: [
          {
            productId: form.productId,
            quantityMilli: Math.round(Number(form.quantity) * 1000)
          }
        ],
        paymentMode: form.paymentMode,
        paidPaise: parseRupeesToPaise(form.paidAmount || 0)
      });
      setOpen(false);
      toast.success("Purchase bill recorded and stock updated");
      void loadData();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Purchase Management"
        description="Record supplier purchase bills, track input GST, update stock automatically, and manage payables."
        actions={
          <Button size="sm" onClick={() => setOpen(true)} className="gap-1.5">
            <Plus className="h-4 w-4" />
            Record Purchase
          </Button>
        }
      />

      <DataTable<PurchaseRecord>
        data={purchases}
        rowKey={(p) => p._id}
        emptyTitle="No purchases recorded yet"
        emptyDescription="Record supplier purchase bills to automatically increment inventory and track input GST."
        columns={[
          {
            key: "num",
            header: "Purchase #",
            render: (p) => (
              <div>
                <p className="font-mono text-xs font-semibold">{p.purchaseNumber}</p>
                <p className="text-xs text-muted-foreground">{formatDateTime(p.purchaseDate)}</p>
              </div>
            )
          },
          {
            key: "sup",
            header: "Supplier",
            render: (p) => p.supplierSnapshot.name
          },
          {
            key: "total",
            header: "Total / Due",
            render: (p) => (
              <div className="font-mono text-xs">
                <p className="font-semibold">{formatPaiseToInr(p.grandTotalPaise)}</p>
                {p.duePaise > 0 ? <p className="text-amber-600">Due: {formatPaiseToInr(p.duePaise)}</p> : null}
              </div>
            )
          },
          {
            key: "status",
            header: "Status",
            render: (p) => <Badge variant={p.status === "PAID" ? "success" : "warning"}>{p.status}</Badge>
          }
        ]}
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Supplier Purchase</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRecordPurchase} className="space-y-3">
            <div className="space-y-1">
              <Label>Supplier *</Label>
              <Select value={form.supplierId} onValueChange={(v) => setForm({ ...form, supplierId: v })}>
                <SelectTrigger><SelectValue placeholder="Select supplier" /></SelectTrigger>
                <SelectContent>
                  {suppliers.map((s) => (
                    <SelectItem key={s._id} value={s._id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Product *</Label>
              <Select value={form.productId} onValueChange={(v) => setForm({ ...form, productId: v })}>
                <SelectTrigger><SelectValue placeholder="Select product" /></SelectTrigger>
                <SelectContent>
                  {products.map((p) => (
                    <SelectItem key={p._id} value={p._id}>{p.name} ({p.sku})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Quantity</Label>
                <Input value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} required />
              </div>
              <div className="space-y-1">
                <Label>Paid Now (INR)</Label>
                <Input value={form.paidAmount} onChange={(e) => setForm({ ...form, paidAmount: e.target.value })} />
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={!form.supplierId || !form.productId}>
              Save Purchase &amp; Update Stock
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
