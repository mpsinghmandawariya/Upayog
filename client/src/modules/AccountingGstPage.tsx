import { useCallback, useEffect, useState } from "react";
import { BookOpen, Download, Plus } from "lucide-react";
import { toast } from "sonner";
import { DataTable } from "@/components/common/DataTable";
import { MetricCard } from "@/components/common/MetricCard";
import { PageHeader } from "@/components/common/PageHeader";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { extractApiError } from "@/services/apiClient";
import { commerceService, downloadAuthenticatedFile } from "@/services/commerceService";
import { formatDate, formatPaiseToInr, parseRupeesToPaise } from "@/utils/formatters";

export function AccountingGstPage() {
  const { activeBusinessId } = useAuth();
  const [statements, setStatements] = useState<Awaited<ReturnType<typeof commerceService.getAccountingStatements>> | null>(null);
  const [gst, setGst] = useState<Awaited<ReturnType<typeof commerceService.getGstSummary>> | null>(null);
  const [expenses, setExpenses] = useState<Awaited<ReturnType<typeof commerceService.listExpenses>>>([]);
  const [expenseOpen, setExpenseOpen] = useState(false);

  const [expForm, setExpForm] = useState({
    category: "Rent & Utilities",
    title: "",
    amount: "",
    paymentMode: "CASH"
  });

  const loadAll = useCallback(async () => {
    if (!activeBusinessId) return;
    try {
      const [st, g, ex] = await Promise.all([
        commerceService.getAccountingStatements(),
        commerceService.getGstSummary(),
        commerceService.listExpenses()
      ]);
      setStatements(st);
      setGst(g);
      setExpenses(ex);
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  }, [activeBusinessId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await commerceService.createExpense({
        category: expForm.category,
        title: expForm.title,
        amountPaise: parseRupeesToPaise(expForm.amount),
        paymentMode: expForm.paymentMode
      });
      setExpenseOpen(false);
      setExpForm({ category: "Rent & Utilities", title: "", amount: "", paymentMode: "CASH" });
      toast.success("Expense posted to general ledger");
      void loadAll();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Accounting Ledger & GST Reports"
        description="Double-entry trial balance, Profit & Loss, Balance Sheet, Expenses, and GSTR tax summaries."
        actions={
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => void downloadAuthenticatedFile("/gst/export?format=csv", "upayog-gst.csv")}
              className="gap-1.5"
            >
              <Download className="h-3.5 w-3.5" />
              GST CSV
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void downloadAuthenticatedFile("/gst/export?format=xlsx", "upayog-gst.xlsx")}
              className="gap-1.5"
            >
              <Download className="h-3.5 w-3.5" />
              GST Excel
            </Button>
            <Button size="sm" onClick={() => setExpenseOpen(true)} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Record Expense
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Revenue (Ledger)"
          value={formatPaiseToInr(statements?.profitAndLoss.totalRevenuePaise ?? 0)}
          icon={BookOpen}
        />
        <MetricCard
          title="Net Profit / Loss"
          value={formatPaiseToInr(statements?.profitAndLoss.netProfitPaise ?? 0)}
          tone={(statements?.profitAndLoss.netProfitPaise ?? 0) >= 0 ? "success" : "danger"}
        />
        <MetricCard
          title="Output GST"
          value={formatPaiseToInr(gst?.outputTax.totalTaxPaise ?? 0)}
          subtitle={`Input ITC: ${formatPaiseToInr(gst?.inputTaxCredit.totalTaxPaise ?? 0)}`}
        />
        <MetricCard
          title="Net GST Payable"
          value={formatPaiseToInr(gst?.netTaxPayablePaise ?? 0)}
          subtitle={statements?.isBalanced ? "Trial Balance: Balanced" : "Check Ledger"}
        />
      </div>

      <Tabs defaultValue="trial">
        <TabsList>
          <TabsTrigger value="trial">Trial Balance</TabsTrigger>
          <TabsTrigger value="gst">GST &amp; HSN Summary</TabsTrigger>
          <TabsTrigger value="expenses">Expenses ({expenses.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="trial">
          <DataTable
            data={statements?.trialBalance ?? []}
            rowKey={(r) => r.accountCode}
            columns={[
              { key: "code", header: "Code", render: (r) => <span className="font-mono text-xs">{r.accountCode}</span> },
              { key: "name", header: "Account", render: (r) => r.accountName },
              { key: "type", header: "Type", render: (r) => <Badge variant="outline">{r.accountType}</Badge> },
              { key: "dr", header: "Debit", render: (r) => <span className="font-mono text-xs">{formatPaiseToInr(r.totalDebitPaise)}</span> },
              { key: "cr", header: "Credit", render: (r) => <span className="font-mono text-xs">{formatPaiseToInr(r.totalCreditPaise)}</span> }
            ]}
          />
        </TabsContent>

        <TabsContent value="gst" className="space-y-4">
          {gst?.filingProviderStatus ? (
            <Alert variant="warning">
              <AlertTitle>GST Compliance Export Mode</AlertTitle>
              <AlertDescription>{gst.filingProviderStatus.note}</AlertDescription>
            </Alert>
          ) : null}

          <DataTable
            data={gst?.hsnSummary ?? []}
            rowKey={(h) => `${h._id.hsnCode}-${h._id.gstRateBps}`}
            columns={[
              { key: "hsn", header: "HSN/SAC", render: (h) => <span className="font-mono text-xs">{h._id.hsnCode}</span> },
              { key: "rate", header: "Rate", render: (h) => <span className="font-mono text-xs">{(h._id.gstRateBps / 100).toFixed(2)}%</span> },
              { key: "taxable", header: "Taxable", render: (h) => <span className="font-mono text-xs">{formatPaiseToInr(h.taxablePaise)}</span> },
              { key: "cgst", header: "CGST", render: (h) => <span className="font-mono text-xs">{formatPaiseToInr(h.cgstPaise)}</span> },
              { key: "sgst", header: "SGST", render: (h) => <span className="font-mono text-xs">{formatPaiseToInr(h.sgstPaise)}</span> },
              { key: "igst", header: "IGST", render: (h) => <span className="font-mono text-xs">{formatPaiseToInr(h.igstPaise)}</span> }
            ]}
          />
        </TabsContent>

        <TabsContent value="expenses">
          <DataTable
            data={expenses}
            rowKey={(e) => e._id}
            columns={[
              { key: "date", header: "Date", render: (e) => formatDate(e.expenseDate) },
              { key: "cat", header: "Category", render: (e) => <Badge variant="secondary">{e.category}</Badge> },
              { key: "title", header: "Description", render: (e) => e.title },
              { key: "amt", header: "Amount", render: (e) => <span className="font-mono text-xs">{formatPaiseToInr(e.amountPaise)}</span> }
            ]}
          />
        </TabsContent>
      </Tabs>

      <Dialog open={expenseOpen} onOpenChange={setExpenseOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Operating Expense</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddExpense} className="space-y-3">
            <div className="space-y-1">
              <Label>Category</Label>
              <Input value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })} required />
            </div>
            <div className="space-y-1">
              <Label>Description</Label>
              <Input value={expForm.title} onChange={(e) => setExpForm({ ...expForm, title: e.target.value })} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Amount (INR)</Label>
                <Input value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} required />
              </div>
              <div className="space-y-1">
                <Label>Mode</Label>
                <Select value={expForm.paymentMode} onValueChange={(v) => setExpForm({ ...expForm, paymentMode: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CASH">Cash</SelectItem>
                    <SelectItem value="UPI">UPI</SelectItem>
                    <SelectItem value="BANK_TRANSFER">Bank</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button type="submit" className="w-full">Record Expense</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
