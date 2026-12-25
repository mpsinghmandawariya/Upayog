import { Component, lazy, Suspense, type ComponentType, type ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Loader2, RefreshCw } from "lucide-react";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import { PublicLayout } from "@/layouts/PublicLayout";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { canAccessFeature, type FeatureKey } from "@/utils/accessControl";

function lazyNamed<TModule extends Record<string, unknown>, TKey extends keyof TModule>(
  loader: () => Promise<TModule>,
  exportName: TKey
) {
  return lazy(async () => {
    const mod = await loader();
    return { default: mod[exportName] as ComponentType<Record<string, never>> };
  });
}

// Route-level code-split chunks
const HomePage = lazyNamed(() => import("@/pages/HomePage"), "HomePage");
const LoginPage = lazyNamed(() => import("@/pages/LoginPage"), "LoginPage");
const RegisterPage = lazyNamed(() => import("@/pages/RegisterPage"), "RegisterPage");
const VerifyOtpPage = lazyNamed(() => import("@/pages/VerifyOtpPage"), "VerifyOtpPage");
const ForgotPasswordPage = lazyNamed(() => import("@/pages/ForgotPasswordPage"), "ForgotPasswordPage");
const ResetPasswordPage = lazyNamed(() => import("@/pages/ResetPasswordPage"), "ResetPasswordPage");
const SystemStatusPage = lazyNamed(() => import("@/pages/SystemStatusPage"), "SystemStatusPage");
const DesignPrototypePage = lazyNamed(() => import("@/pages/DesignPrototypePage"), "DesignPrototypePage");
const RoadmapPage = lazyNamed(() => import("@/pages/RoadmapPage"), "RoadmapPage");
const PublicCataloguePage = lazyNamed(() => import("@/modules/PublicCataloguePage"), "PublicCataloguePage");
const OnboardingPage = lazyNamed(() => import("@/pages/OnboardingPage"), "OnboardingPage");
const DashboardPage = lazyNamed(() => import("@/pages/DashboardPage"), "DashboardPage");
const ProfilePage = lazyNamed(() => import("@/pages/ProfilePage"), "ProfilePage");
const NotFoundPage = lazyNamed(() => import("@/pages/NotFoundPage"), "NotFoundPage");

const InventoryPage = lazyNamed(() => import("@/modules/InventoryPage"), "InventoryPage");
const PosBillingPage = lazyNamed(() => import("@/modules/PosBillingPage"), "PosBillingPage");
const PurchasesPage = lazyNamed(() => import("@/modules/PurchasesPage"), "PurchasesPage");
const PartiesPage = lazyNamed(() => import("@/modules/PartiesPage"), "PartiesPage");
const PaymentsPage = lazyNamed(() => import("@/modules/PaymentsPage"), "PaymentsPage");
const AccountingGstPage = lazyNamed(() => import("@/modules/AccountingGstPage"), "AccountingGstPage");
const JewelleryPage = lazyNamed(() => import("@/modules/JewelleryPage"), "JewelleryPage");
const GoldLoansPage = lazyNamed(() => import("@/modules/GoldLoansPage"), "GoldLoansPage");
const RentalPage = lazyNamed(() => import("@/modules/RentalPage"), "RentalPage");
const MoreMenuPage = lazyNamed(() => import("@/modules/MoreMenuPage"), "MoreMenuPage");
const EmployeesRolesPage = lazyNamed(() => import("@/modules/EmployeesRolesPage"), "EmployeesRolesPage");
const BusinessSettingsPage = lazyNamed(() => import("@/modules/BusinessSettingsPage"), "BusinessSettingsPage");
const SubscriptionPage = lazyNamed(() => import("@/modules/SubscriptionPage"), "SubscriptionPage");
const NotificationsPage = lazyNamed(() => import("@/modules/NotificationsPage"), "NotificationsPage");
const SuperAdminPage = lazyNamed(() => import("@/modules/SuperAdminPage"), "SuperAdminPage");

function RouteChunkFallback() {
  return (
    <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
      <span>Loading workspace module...</span>
    </div>
  );
}

interface ChunkErrorBoundaryState {
  hasError: boolean;
}

class ChunkErrorBoundary extends Component<{ children: ReactNode }, ChunkErrorBoundaryState> {
  state: ChunkErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ChunkErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto my-12 max-w-md rounded-2xl border bg-card p-6 text-center shadow-sm">
          <h2 className="text-lg font-bold">Page Update Available</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            A newer version of this Upayog module was deployed to the CDN. Reload to load the latest bundle.
          </p>
          <Button
            type="button"
            className="mt-4 gap-2"
            onClick={() => window.location.reload()}
          >
            <RefreshCw className="h-4 w-4" />
            Reload Page
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}

function LazyRouteShell({ children }: { children: ReactNode }) {
  return (
    <ChunkErrorBoundary>
      <Suspense fallback={<RouteChunkFallback />}>{children}</Suspense>
    </ChunkErrorBoundary>
  );
}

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
      <LazyRouteShell>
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
      </LazyRouteShell>
    </BrowserRouter>
  );
}
