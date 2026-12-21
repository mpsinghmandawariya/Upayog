import { apiClient } from "./apiClient";

export const industryService = {
  // Jewellery
  async listMetalRates() {
    const res = await apiClient.get("/jewellery/rates");
    return res.data.data.rates as Array<{
      _id: string;
      metalType: string;
      purity: string;
      ratePerGramPaise: number;
      effectiveDate: string;
    }>;
  },
  async createMetalRate(input: { metalType: string; purity: string; ratePerGramPaise: number }) {
    const res = await apiClient.post("/jewellery/rates", input);
    return res.data.data.rate;
  },
  async listJewelleryItems() {
    const res = await apiClient.get("/jewellery/items");
    return res.data.data.items as Array<{
      _id: string;
      itemCode: string;
      name: string;
      metalType: string;
      purity: string;
      grossWeightMg: number;
      stoneWeightMg: number;
      netWeightMg: number;
      huid?: string;
      photos?: string[];
      isSold: boolean;
      valuation: {
        metalBasePaise: number;
        makingChargePaise: number;
        wastagePaise: number;
        gstPaise: number;
        totalIndicativePaise: number;
      } | null;
    }>;
  },
  async createJewelleryItem(input: Record<string, unknown>) {
    const res = await apiClient.post("/jewellery/items", input);
    return res.data.data.item;
  },
  async listCatalogues() {
    const res = await apiClient.get("/jewellery/catalogues");
    return res.data.data.catalogues as Array<{
      _id: string;
      slug: string;
      title: string;
      description?: string;
      itemIds: string[];
    }>;
  },
  async createCatalogue(input: { title: string; description?: string; itemIds: string[] }) {
    const res = await apiClient.post("/jewellery/catalogues", input);
    return res.data.data as { catalogue: { slug: string; title: string }; publicPath: string; whatsappShareUrl: string };
  },
  async getPublicCatalogue(slug: string) {
    const res = await apiClient.get(`/jewellery/catalogues/public/${slug}`);
    return res.data.data as {
      catalogue: { title: string; description?: string; slug: string };
      items: Array<{
        id: string;
        itemCode: string;
        name: string;
        metalType: string;
        purity: string;
        netWeightMg: number;
        huid?: string;
        valuation?: { totalIndicativePaise: number } | null;
      }>;
    };
  },

  // Gold Loans
  async listGoldLoans() {
    const res = await apiClient.get("/gold-loans");
    return res.data.data.loans as Array<{
      _id: string;
      loanNumber: string;
      customerKyc: { fullName: string; mobile: string; idType: string; idNumberMasked: string };
      sanctionedPrincipalPaise: number;
      outstandingPrincipalPaise: number;
      monthlyInterestBps: number;
      monthlyInterestPaise: number;
      totalValuationPaise: number;
      dueDate: string;
      status: string;
    }>;
  },
  async createGoldLoan(input: Record<string, unknown>) {
    const res = await apiClient.post("/gold-loans", input);
    return res.data.data;
  },
  async recordLoanRepayment(loanId: string, input: Record<string, unknown>) {
    const res = await apiClient.post(`/gold-loans/${loanId}/repayments`, input);
    return res.data.data;
  },
  async releaseGoldLoanItems(loanId: string) {
    const res = await apiClient.post(`/gold-loans/${loanId}/release`, {});
    return res.data.data;
  },

  // Rental
  async listRentalAssets() {
    const res = await apiClient.get("/rental/assets");
    return res.data.data.assets as Array<{
      _id: string;
      assetCode: string;
      name: string;
      category: string;
      photoUrls?: string[];
      addressOrLocation: string;
      ownerName: string;
      defaultMonthlyRentPaise: number;
      defaultSecurityDepositPaise: number;
      availabilityStatus: "AVAILABLE" | "RENTED" | "MAINTENANCE";
    }>;
  },
  async createRentalAsset(input: Record<string, unknown>) {
    const res = await apiClient.post("/rental/assets", input);
    return res.data.data.asset;
  },
  async listTenants() {
    const res = await apiClient.get("/rental/tenants");
    return res.data.data.tenants as Array<{
      _id: string;
      tenantCode: string;
      name: string;
      mobile: string;
      email?: string;
      idNumberMasked?: string;
    }>;
  },
  async createTenant(input: Record<string, unknown>) {
    const res = await apiClient.post("/rental/tenants", input);
    return res.data.data.tenant;
  },
  async listAgreements() {
    const res = await apiClient.get("/rental/agreements");
    return res.data.data.agreements as Array<{
      _id: string;
      agreementNumber: string;
      assetId?: { _id: string; name: string; category: string; addressOrLocation: string };
      tenantId?: { _id: string; name: string; mobile: string };
      rentAmountPaise: number;
      securityDepositPaise: number;
      startDate: string;
      endDate: string;
      status: string;
    }>;
  },
  async createAgreement(input: Record<string, unknown>) {
    const res = await apiClient.post("/rental/agreements", input);
    return res.data.data;
  },
  async getAgreementSchedules(agreementId: string) {
    const res = await apiClient.get(`/rental/agreements/${agreementId}/schedules`);
    return res.data.data.schedules as Array<{
      _id: string;
      periodLabel: string;
      dueDate: string;
      rentAmountPaise: number;
      lateFeePaise: number;
      paidPaise: number;
      status: string;
    }>;
  },
  async payRent(input: Record<string, unknown>) {
    const res = await apiClient.post("/rental/payments", input);
    return res.data.data;
  },
  async createOnlineRentOrder(scheduleId: string) {
    const res = await apiClient.post(
      "/rental/payments/gateway-order",
      { scheduleId },
      { headers: { "Idempotency-Key": crypto.randomUUID() } }
    );
    return res.data.data;
  },
  async terminateAgreement(agreementId: string) {
    const res = await apiClient.post(`/rental/agreements/${agreementId}/terminate`, {});
    return res.data.data;
  },
  async getRentalSummary() {
    const res = await apiClient.get("/rental/reports/summary");
    return res.data.data as {
      totalAssets: number;
      rentedAssets: number;
      availableAssets: number;
      totalCollectedPaise: number;
      totalPendingPaise: number;
      netRentalIncomePaise: number;
    };
  },

  // Reports, Notifications, Subscriptions, Super-Admin
  async getDashboardAnalytics(range = "month") {
    const res = await apiClient.get("/reports/dashboard", { params: { range } });
    return res.data.data as {
      kpis: Record<string, number>;
      charts: {
        dailySalesTrend: Array<{ date: string; salesPaise: number; invoices: number }>;
        paymentMethods: Array<{ mode: string; amountPaise: number; count: number }>;
      };
    };
  },
  async listNotifications() {
    const res = await apiClient.get("/notifications");
    return res.data.data as {
      notifications: Array<{
        _id: string;
        type: string;
        title: string;
        message: string;
        isRead: boolean;
        createdAt: string;
      }>;
      unreadCount: number;
    };
  },
  async scanReminders() {
    const res = await apiClient.post("/notifications/scan-reminders");
    return res.data.data as { generatedCount: number };
  },
  async markNotificationRead(id: string) {
    await apiClient.post(`/notifications/${id}/read`);
  },
  async markAllNotificationsRead() {
    await apiClient.post("/notifications/read-all");
  },
  async listPlans() {
    const res = await apiClient.get("/subscriptions/plans");
    return res.data.data.plans as Array<{
      code: string;
      name: string;
      description: string;
      monthlyPricePaise: number;
      yearlyPricePaise: number;
      maxBusinesses: number;
      maxEmployeesPerBusiness: number;
      maxStorageMb: number;
      features: string[];
    }>;
  },
  async getOrgSubscription(organizationId: string) {
    const res = await apiClient.get(`/subscriptions/current/${organizationId}`);
    return res.data.data as {
      subscription: { planCode: string; billingCycle: string; status: string; currentPeriodEnd: string };
      plan: { name: string; maxBusinesses: number; maxEmployeesPerBusiness: number };
      usage: { businessesUsed: number; employeesUsed: number };
    };
  },
  async changePlan(input: { organizationId: string; planCode: string; billingCycle: "MONTHLY" | "YEARLY" }) {
    const res = await apiClient.post("/subscriptions/change-plan", input);
    return res.data.data;
  },
  async getAdminOverview() {
    const res = await apiClient.get("/admin/overview");
    return res.data.data as {
      stats: Record<string, number>;
      businessesByType: Array<{ businessType: string; count: number }>;
      recentAuditLogs: Array<{ _id: string; action: string; resourceType: string; createdAt: string }>;
    };
  },
  async getAdminUsers() {
    const res = await apiClient.get("/admin/users");
    return res.data.data.users as Array<{
      _id: string;
      fullName: string;
      email: string;
      mobile: string;
      isActive: boolean;
      isPlatformSuperAdmin: boolean;
    }>;
  },
  async toggleAdminUserStatus(userId: string, isActive: boolean) {
    const res = await apiClient.patch(`/admin/users/${userId}/status`, { isActive });
    return res.data.data.user;
  },
  async getAdminBusinesses() {
    const res = await apiClient.get("/admin/businesses");
    return res.data.data.businesses as Array<{
      _id: string;
      name: string;
      code: string;
      businessType: string;
      city: string;
      state: string;
      status: string;
    }>;
  }
};
