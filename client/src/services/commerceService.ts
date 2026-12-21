import { apiClient, getApiBaseUrl, getStoredAccessToken, getStoredBusinessId } from "./apiClient";

export interface ProductRecord {
  _id: string;
  productCode: string;
  sku: string;
  barcode?: string;
  imageUrl?: string;
  name: string;
  categoryId?: { _id: string; name: string } | string;
  purchasePricePaise: number;
  sellingPricePaise: number;
  wholesalePricePaise: number;
  retailPricePaise: number;
  mrpPaise?: number;
  gstRateBps: number;
  hsnCode?: string;
  unit: string;
  minStockMilli: number;
  totalStockMilli?: number;
  attributes?: Record<string, unknown>;
  isActive: boolean;
}

export interface PartyRecord {
  _id: string;
  customerCode?: string;
  supplierCode?: string;
  name: string;
  mobile: string;
  email?: string;
  gstin?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  customerCategory?: string;
  outstandingPaise: number;
}

export interface SaleRecord {
  _id: string;
  invoiceNumber: string;
  invoiceDate: string;
  customerSnapshot: { name: string; mobile?: string; state?: string; gstin?: string };
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  grandTotalPaise: number;
  paidPaise: number;
  duePaise: number;
  paymentMode: string;
  status: string;
  items: Array<{
    productId: string;
    sku: string;
    productName: string;
    unit: string;
    quantityMilli: number;
    unitPricePaise: number;
    lineTotalPaise: number;
  }>;
}

export interface PurchaseRecord {
  _id: string;
  purchaseNumber: string;
  purchaseDate: string;
  supplierSnapshot: { name: string; mobile: string };
  taxablePaise: number;
  totalTaxPaise: number;
  grandTotalPaise: number;
  paidPaise: number;
  duePaise: number;
  status: string;
}

export interface PaymentRecord {
  _id: string;
  receiptNumber: string;
  direction: "INBOUND" | "OUTBOUND";
  referenceType: string;
  amountPaise: number;
  paymentMode: string;
  status: string;
  paymentDate: string;
  notes?: string;
}

export async function downloadAuthenticatedFile(path: string, filename: string): Promise<void> {
  const token = getStoredAccessToken();
  const businessId = getStoredBusinessId();
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(businessId ? { "X-Business-Id": businessId } : {})
    }
  });
  if (!response.ok) {
    throw new Error(`Failed to download ${filename} (${response.status})`);
  }
  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

export const commerceService = {
  async listCategories() {
    const res = await apiClient.get("/categories");
    return res.data.data.categories as Array<{ _id: string; name: string; description?: string }>;
  },

  async createCategory(input: { name: string; description?: string }) {
    const res = await apiClient.post("/categories", input);
    return res.data.data.category;
  },

  async listProducts(search?: string): Promise<ProductRecord[]> {
    const res = await apiClient.get("/inventory", { params: { search, limit: 100 } });
    return res.data.data.products as ProductRecord[];
  },

  async createProduct(input: Record<string, unknown>) {
    const res = await apiClient.post("/inventory", input);
    return res.data.data.product as ProductRecord;
  },

  async updateProduct(productId: string, input: Record<string, unknown>) {
    const res = await apiClient.patch(`/inventory/${productId}`, input);
    return res.data.data.product as ProductRecord;
  },

  async archiveProduct(productId: string) {
    await apiClient.delete(`/inventory/${productId}`);
  },

  async listExpiringProducts(days = 45) {
    const res = await apiClient.get("/inventory/expiring", { params: { days } });
    return res.data.data.products as ProductRecord[];
  },

  async getLowStock() {
    const res = await apiClient.get("/stock/low-stock");
    return res.data.data.items as Array<{
      productId: string;
      name: string;
      sku: string;
      unit: string;
      minStockMilli: number;
      currentStockMilli: number;
    }>;
  },

  async getStockMovements() {
    const res = await apiClient.get("/stock/movements", { params: { limit: 50 } });
    return res.data.data.movements as Array<{
      _id: string;
      movementType: string;
      quantityDeltaMilli: number;
      balanceAfterMilli: number;
      notes?: string;
      createdAt: string;
      productId?: { name: string; sku: string; unit: string };
      branchId?: { name: string; code: string };
    }>;
  },

  async adjustStock(input: {
    branchId: string;
    productId: string;
    direction: "IN" | "OUT";
    quantityMilli: number;
    notes?: string;
  }) {
    const res = await apiClient.post("/stock/adjust", input);
    return res.data.data;
  },

  async transferStock(input: {
    fromBranchId: string;
    toBranchId: string;
    productId: string;
    quantityMilli: number;
    notes?: string;
  }) {
    const res = await apiClient.post("/stock/transfer", input);
    return res.data.data;
  },

  async listCustomers(search?: string): Promise<PartyRecord[]> {
    const res = await apiClient.get("/customers", { params: { search, limit: 100 } });
    return res.data.data.customers as PartyRecord[];
  },

  async createCustomer(input: Record<string, unknown>) {
    const res = await apiClient.post("/customers", input);
    return res.data.data.customer as PartyRecord;
  },

  async getCustomerLedger(customerId: string) {
    const res = await apiClient.get(`/customers/${customerId}/ledger`);
    return res.data.data as {
      customer: PartyRecord;
      sales: SaleRecord[];
      payments: PaymentRecord[];
    };
  },

  async listSuppliers(search?: string): Promise<PartyRecord[]> {
    const res = await apiClient.get("/suppliers", { params: { search, limit: 100 } });
    return res.data.data.suppliers as PartyRecord[];
  },

  async createSupplier(input: Record<string, unknown>) {
    const res = await apiClient.post("/suppliers", input);
    return res.data.data.supplier as PartyRecord;
  },

  async getSupplierLedger(supplierId: string) {
    const res = await apiClient.get(`/suppliers/${supplierId}/ledger`);
    return res.data.data as {
      supplier: PartyRecord;
      purchases: PurchaseRecord[];
      payments: PaymentRecord[];
    };
  },

  async listSales(search?: string): Promise<SaleRecord[]> {
    const res = await apiClient.get("/sales", { params: { search, limit: 50 } });
    return res.data.data.sales as SaleRecord[];
  },

  async createSale(input: Record<string, unknown>): Promise<SaleRecord> {
    const res = await apiClient.post("/sales", input);
    return res.data.data.sale as SaleRecord;
  },

  async cancelSale(saleId: string, reason: string) {
    const res = await apiClient.post(`/sales/${saleId}/cancel`, { reason });
    return res.data.data.sale as SaleRecord;
  },

  async shareSale(saleId: string, channel: "WHATSAPP" | "EMAIL") {
    const res = await apiClient.post(`/sales/${saleId}/share`, { channel });
    return res.data.data as {
      channel: string;
      whatsappUrl?: string;
      deliveryStatus: string;
      message: string;
    };
  },

  async listPurchases(): Promise<PurchaseRecord[]> {
    const res = await apiClient.get("/purchases", { params: { limit: 50 } });
    return res.data.data.purchases as PurchaseRecord[];
  },

  async createPurchase(input: Record<string, unknown>): Promise<PurchaseRecord> {
    const res = await apiClient.post("/purchases", input);
    return res.data.data.purchase as PurchaseRecord;
  },

  async listPayments(): Promise<PaymentRecord[]> {
    const res = await apiClient.get("/payments", { params: { limit: 50 } });
    return res.data.data.payments as PaymentRecord[];
  },

  async recordSettlement(input: {
    partyType: "CUSTOMER" | "SUPPLIER";
    partyId: string;
    amountPaise: number;
    paymentMode: string;
    notes?: string;
  }) {
    const res = await apiClient.post("/payments/settlement", input, {
      headers: { "Idempotency-Key": crypto.randomUUID() }
    });
    return res.data.data;
  },

  async refundPayment(paymentId: string, notes?: string) {
    const res = await apiClient.post(`/payments/${paymentId}/refund`, { notes });
    return res.data.data;
  },

  async getAccountingStatements() {
    const res = await apiClient.get("/accounting/statements");
    return res.data.data as {
      isBalanced: boolean;
      totals: { grandDebitPaise: number; grandCreditPaise: number };
      profitAndLoss: { totalRevenuePaise: number; totalExpensePaise: number; netProfitPaise: number };
      balanceSheet: {
        totalAssetPaise: number;
        totalLiabilityPaise: number;
        totalEquityWithCurrentEarningsPaise: number;
      };
      trialBalance: Array<{
        accountCode: string;
        accountName: string;
        accountType: string;
        totalDebitPaise: number;
        totalCreditPaise: number;
        netBalancePaise: number;
      }>;
    };
  },

  async listExpenses() {
    const res = await apiClient.get("/accounting/expenses");
    return res.data.data.expenses as Array<{
      _id: string;
      category: string;
      title: string;
      amountPaise: number;
      paymentMode: string;
      expenseDate: string;
    }>;
  },

  async createExpense(input: {
    category: string;
    title: string;
    amountPaise: number;
    paymentMode: string;
    notes?: string;
  }) {
    const res = await apiClient.post("/accounting/expenses", input);
    return res.data.data.expense;
  },

  async getGstSummary() {
    const res = await apiClient.get("/gst/summary");
    return res.data.data as {
      outputTax: { taxablePaise: number; cgstPaise: number; sgstPaise: number; igstPaise: number; totalTaxPaise: number };
      inputTaxCredit: { taxablePaise: number; totalTaxPaise: number };
      netTaxPayablePaise: number;
      hsnSummary: Array<{
        _id: { hsnCode: string; gstRateBps: number };
        taxablePaise: number;
        cgstPaise: number;
        sgstPaise: number;
        igstPaise: number;
      }>;
      filingProviderStatus: { authorizedGspConfigured: boolean; note: string };
    };
  }
};
