import type { ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import { PublicLayout } from "@/layouts/PublicLayout";
import { useAuth } from "@/hooks/useAuth";
import { AccountingGstPage } from "@/modules/AccountingGstPage";
import { BusinessSettingsPage } from "@/modules/BusinessSettingsPage";
import { EmployeesRolesPage } from "@/modules/EmployeesRolesPage";
import { GoldLoansPage } from "@/modules/GoldLoansPage";
import { InventoryPage } from "@/modules/InventoryPage";
import { JewelleryPage } from "@/modules/JewelleryPage";
import { MoreMenuPage } from "@/modules/MoreMenuPage";
import { NotificationsPage } from "@/modules/NotificationsPage";
import { PartiesPage } from "@/modules/PartiesPage";
import { PaymentsPage } from "@/modules/PaymentsPage";
import { PosBillingPage } from "@/modules/PosBillingPage";
import { PublicCataloguePage } from "@/modules/PublicCataloguePage";
import { PurchasesPage } from "@/modules/PurchasesPage";
import { RentalPage } from "@/modules/RentalPage";
import { SubscriptionPage } from "@/modules/SubscriptionPage";
import { SuperAdminPage } from "@/modules/SuperAdminPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { DesignPrototypePage } from "@/pages/DesignPrototypePage";
import { ForgotPasswordPage } from "@/pages/ForgotPasswordPage";
import { HomePage } from "@/pages/HomePage";
import { LoginPage } from "@/pages/LoginPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { OnboardingPage } from "@/pages/OnboardingPage";
import { ProfilePage } from "@/pages/ProfilePage";
import { RegisterPage } from "@/pages/RegisterPage";
import { ResetPasswordPage } from "@/pages/ResetPasswordPage";
import { RoadmapPage } from "@/pages/RoadmapPage";
import { SystemStatusPage } from "@/pages/SystemStatusPage";
import { VerifyOtpPage } from "@/pages/VerifyOtpPage";
import { canAccessFeature, type FeatureKey } from "@/utils/accessControl";

function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Loading Upayog workspace...
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function RequireFeature({ feature, children }: { feature: FeatureKey; children: ReactNode }) {
  const { activeBusinessDetails, isLoading } = useAuth();
  if (isLoading) return null;
  if (!activeBusinessDetails) {
    return <Navigate to="/onboarding" replace />;
  }
  if (!canAccessFeature(feature, activeBusinessDetails)) {
    return <Navigate to="/app" replace />;
  }
  return <>{children}</>;
}

function RequireSuperAdmin({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  if (!user?.isPlatformSuperAdmin) {
    return <Navigate to="/app" replace />;
  }
  return <>{children}</>;
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Pages */}
        <Route path="/" element={<PublicLayout><HomePage /></PublicLayout>} />
        <Route path="/login" element={<PublicLayout><LoginPage /></PublicLayout>} />
        <Route path="/register" element={<PublicLayout><RegisterPage /></PublicLayout>} />
        <Route path="/verify-otp" element={<PublicLayout><VerifyOtpPage /></PublicLayout>} />
        <Route path="/forgot-password" element={<PublicLayout><ForgotPasswordPage /></PublicLayout>} />
        <Route path="/reset-password" element={<PublicLayout><ResetPasswordPage /></PublicLayout>} />
        <Route path="/system-status" element={<PublicLayout><SystemStatusPage /></PublicLayout>} />
        <Route path="/design-system" element={<PublicLayout><DesignPrototypePage /></PublicLayout>} />
        <Route path="/roadmap" element={<PublicLayout><RoadmapPage /></PublicLayout>} />
        <Route path="/catalogue/:slug" element={<PublicLayout><PublicCataloguePage /></PublicLayout>} />

        {/* Authenticated Onboarding & Workspace */}
        <Route
          path="/onboarding"
          element={
            <RequireAuth>
              <DashboardLayout><OnboardingPage /></DashboardLayout>
            </RequireAuth>
          }
        />
        <Route
          path="/app"
          element={
            <RequireAuth>
              <DashboardLayout><DashboardPage /></DashboardLayout>
            </RequireAuth>
          }
        />
        <Route
          path="/app/inventory"
          element={
            <RequireAuth>
              <DashboardLayout>
                <RequireFeature feature="inventory"><InventoryPage /></RequireFeature>
              </DashboardLayout>
            </RequireAuth>
          }
        />
        <Route
          path="/app/sales"
          element={
            <RequireAuth>
              <DashboardLayout>
                <RequireFeature feature="sales"><PosBillingPage /></RequireFeature>
              </DashboardLayout>
            </RequireAuth>
          }
        />
        <Route
          path="/app/purchases"
          element={
            <RequireAuth>
              <DashboardLayout>
                <RequireFeature feature="purchases"><PurchasesPage /></RequireFeature>
              </DashboardLayout>
            </RequireAuth>
          }
        />
        <Route
          path="/app/parties"
          element={
            <RequireAuth>
              <DashboardLayout>
                <RequireFeature feature="parties"><PartiesPage /></RequireFeature>
              </DashboardLayout>
            </RequireAuth>
          }
        />
        <Route
          path="/app/payments"
          element={
            <RequireAuth>
              <DashboardLayout>
                <RequireFeature feature="payments"><PaymentsPage /></RequireFeature>
              </DashboardLayout>
            </RequireAuth>
          }
        />
        <Route
          path="/app/accounting"
          element={
            <RequireAuth>
              <DashboardLayout>
                <RequireFeature feature="accounting"><AccountingGstPage /></RequireFeature>
              </DashboardLayout>
            </RequireAuth>
          }
        />
        <Route
          path="/app/jewellery"
          element={
            <RequireAuth>
              <DashboardLayout>
                <RequireFeature feature="jewellery"><JewelleryPage /></RequireFeature>
              </DashboardLayout>
            </RequireAuth>
          }
        />
        <Route
          path="/app/gold-loans"
          element={
            <RequireAuth>
              <DashboardLayout>
                <RequireFeature feature="gold_loans"><GoldLoansPage /></RequireFeature>
              </DashboardLayout>
            </RequireAuth>
          }
        />
        <Route
          path="/app/rental"
          element={
            <RequireAuth>
              <DashboardLayout>
                <RequireFeature feature="rental"><RentalPage /></RequireFeature>
              </DashboardLayout>
            </RequireAuth>
          }
        />
        <Route
          path="/app/more"
          element={
            <RequireAuth>
              <DashboardLayout><MoreMenuPage /></DashboardLayout>
            </RequireAuth>
          }
        />
        <Route
          path="/app/team"
          element={
            <RequireAuth>
              <DashboardLayout>
                <RequireFeature feature="team"><EmployeesRolesPage /></RequireFeature>
              </DashboardLayout>
            </RequireAuth>
          }
        />
        <Route
          path="/app/settings"
          element={
            <RequireAuth>
              <DashboardLayout>
                <RequireFeature feature="settings"><BusinessSettingsPage /></RequireFeature>
              </DashboardLayout>
            </RequireAuth>
          }
        />
        <Route
          path="/app/billing"
          element={
            <RequireAuth>
              <DashboardLayout>
                <RequireFeature feature="billing"><SubscriptionPage /></RequireFeature>
              </DashboardLayout>
            </RequireAuth>
          }
        />
        <Route
          path="/app/notifications"
          element={
            <RequireAuth>
              <DashboardLayout>
                <RequireFeature feature="notifications"><NotificationsPage /></RequireFeature>
              </DashboardLayout>
            </RequireAuth>
          }
        />
        <Route
          path="/app/profile"
          element={
            <RequireAuth>
              <DashboardLayout><ProfilePage /></DashboardLayout>
            </RequireAuth>
          }
        />
        <Route
          path="/app/admin"
          element={
            <RequireAuth>
              <RequireSuperAdmin>
                <DashboardLayout><SuperAdminPage /></DashboardLayout>
              </RequireSuperAdmin>
            </RequireAuth>
          }
        />
        <Route path="*" element={<PublicLayout><NotFoundPage /></PublicLayout>} />
      </Routes>
    </BrowserRouter>
  );
}
