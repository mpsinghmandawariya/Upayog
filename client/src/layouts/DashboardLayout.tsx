import { useEffect, useState, type ReactNode } from "react";
import {
  Bell,
  Building2,
  ChevronDown,
  ChevronRight,
  Layers,
  LayoutGrid,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  QrCode,
  ShieldAlert,
  X
} from "lucide-react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { BusinessCategoryIcon } from "@/components/common/BusinessCategoryIcon";
import { GrowwAccountSwitcher } from "@/components/common/GrowwAccountSwitcher";
import { LanguageToggle } from "@/components/common/LanguageToggle";
import { OdooAppLauncher } from "@/components/common/OdooAppLauncher";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { UpiPaymentQrCard } from "@/components/common/UpiPaymentQrCard";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { industryService } from "@/services/industryService";
import { canAccessFeature, getPrimaryNavFeatures } from "@/utils/accessControl";
import { getOdooAppCatalog, type NavSectionKey, type OdooAppItem } from "@/utils/odooNavigation";

const SIDEBAR_STORAGE_KEY = "upayog-odoo-sidebar-collapsed";

const SECTION_LABELS: Record<NavSectionKey, { en: string; hi: string }> = {
  WORK: { en: "Daily Operations", hi: "दैनिक कार्य" },
  PEOPLE_MONEY: { en: "People & Finance", hi: "ग्राहक, स्टाफ व हिसाब" },
  SYSTEM: { en: "Configuration", hi: "सेटिंग्स व प्लान" }
};

export function DashboardLayout({ children }: { children: ReactNode }) {
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [launcherOpen, setLauncherOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [unreadCount, setUnreadCount] = useState(0);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, businesses, activeBusinessId, activeBusinessDetails } = useAuth();
  const { t } = useLanguage();

  useEffect(() => {
    if (!activeBusinessId) {
      setUnreadCount(0);
      return;
    }
    let active = true;
    industryService
      .listNotifications()
      .then((res) => {
        if (active) setUnreadCount(res.unreadCount);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeBusinessId]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage write issue
      }
      return next;
    });
  };

  const catalog = getOdooAppCatalog(activeBusinessDetails);
  const groupedSections: Array<{ key: NavSectionKey; items: OdooAppItem[] }> = (
    ["WORK", "PEOPLE_MONEY", "SYSTEM"] as const
  )
    .map((key) => ({
      key,
      items: catalog.filter((item) => item.section === key)
    }))
    .filter((group) => group.items.length > 0);

  const primaryFeatureKeys = getPrimaryNavFeatures(activeBusinessDetails);
  const mobileBottomApps = primaryFeatureKeys
    .map((f) => catalog.find((item) => item.feature === f))
    .filter((x): x is OdooAppItem => Boolean(x));

  const currentApp =
    catalog.find((item) =>
      item.to === "/app" ? location.pathname === "/app" : location.pathname.startsWith(item.to)
    ) ?? null;

  const currentBreadcrumb = (() => {
    if (location.pathname === "/onboarding") return t("Add Business", "नया व्यवसाय");
    if (location.pathname === "/app/profile") return t("My Profile", "मेरी प्रोफ़ाइल");
    if (location.pathname === "/app/admin") return "Super-Admin";
    if (location.pathname === "/app/more") return t("All Menus", "सभी विकल्प");
    return currentApp ? t(currentApp.titleEn, currentApp.titleHi) : t("Home", "होम");
  })();

  const initials = (user?.fullName ?? "U")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const renderSidebarInner = (compactMode: boolean) => (
    <div
      className="flex h-full flex-col justify-between overflow-y-auto px-2.5 py-3"
      style={{
        backgroundColor: "var(--sidebar-bg)",
        color: "var(--sidebar-fg)"
      }}
    >
      <div className="space-y-4">
        {/* Top Odoo Brand & 9-Dot Launcher Header */}
        <div
          className={`flex items-center ${
            compactMode ? "justify-center" : "justify-between px-1.5"
          } h-10`}
        >
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setMobileDrawerOpen(false);
                setLauncherOpen(true);
              }}
              title={t("Open All Apps (Odoo Grid)", "सभी ऐप्स खोलें")}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform hover:scale-105"
              style={{
                backgroundColor: "var(--sidebar-accent)",
                color: "#141210"
              }}
            >
              <LayoutGrid className="h-5 w-5" />
            </button>
            {!compactMode ? (
              <Link
                to="/app"
                onClick={() => setMobileDrawerOpen(false)}
                className="min-w-0 leading-tight"
              >
                <p className="text-base font-extrabold tracking-tight">Upayog</p>
                <p className="truncate text-[10px]" style={{ color: "var(--sidebar-muted)" }}>
                  {activeBusinessDetails?.membership.roleName ?? t("Business OS", "व्यापार ऐप")}
                </p>
              </Link>
            ) : null}
          </div>

          {!compactMode ? (
            <button
              type="button"
              onClick={toggleCollapsed}
              className="hidden h-7 w-7 items-center justify-center rounded-lg opacity-70 transition hover:bg-white/10 hover:opacity-100 md:inline-flex"
              aria-label={t("Collapse sidebar", "साइडबार छोटा करें")}
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        {/* Grouped Odoo App Navigation */}
        {activeBusinessDetails ? (
          <nav className="space-y-4">
            {groupedSections.map((group) => (
              <div key={group.key} className="space-y-1">
                {!compactMode ? (
                  <p
                    className="px-2.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: "var(--sidebar-muted)" }}
                  >
                    {t(SECTION_LABELS[group.key].en, SECTION_LABELS[group.key].hi)}
                  </p>
                ) : (
                  <div className="mx-2 my-1 border-t border-white/10" />
                )}

                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === "/app"}
                      title={compactMode ? t(item.titleEn, item.titleHi) : undefined}
                      onClick={() => setMobileDrawerOpen(false)}
                      style={({ isActive }) =>
                        isActive
                          ? {
                              backgroundColor: "rgba(255,255,255,0.14)",
                              color: "var(--sidebar-fg)",
                              borderLeft: compactMode ? "none" : "3px solid var(--sidebar-accent)"
                            }
                          : { color: "var(--sidebar-muted)" }
                      }
                      className={`group flex items-center rounded-xl transition-all hover:bg-white/10 ${
                        compactMode ? "justify-center p-2" : "justify-between px-2.5 py-2"
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg shadow-xs transition-transform group-hover:scale-105 ${item.squircleClass}`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        {!compactMode ? (
                          <span className="truncate text-[13px] font-semibold">
                            {t(item.titleEn, item.titleHi)}
                          </span>
                        ) : null}
                      </span>

                      {!compactMode && item.to === "/app/notifications" && unreadCount > 0 ? (
                        <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-destructive px-1.5 text-[10px] font-bold text-white">
                          {unreadCount}
                        </span>
                      ) : null}
                    </NavLink>
                  );
                })}
              </div>
            ))}

            {user?.isPlatformSuperAdmin ? (
              <div className="space-y-1 border-t border-white/10 pt-2">
                <NavLink
                  to="/app/admin"
                  onClick={() => setMobileDrawerOpen(false)}
                  title={compactMode ? "Super-Admin Portal" : undefined}
                  className={`flex items-center rounded-xl transition-colors hover:bg-white/10 ${
                    compactMode ? "justify-center p-2" : "gap-2.5 px-2.5 py-2"
                  }`}
                  style={{ color: "var(--sidebar-accent)" }}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/15">
                    <ShieldAlert className="h-4 w-4" />
                  </span>
                  {!compactMode ? (
                    <span className="text-[13px] font-semibold">Super-Admin</span>
                  ) : null}
                </NavLink>
              </div>
            ) : null}
          </nav>
        ) : (
          <div className="space-y-2 px-1">
            <Link
              to="/onboarding"
              onClick={() => setMobileDrawerOpen(false)}
              className="flex items-center justify-center gap-2 rounded-xl bg-white/15 py-2.5 text-xs font-bold text-white hover:bg-white/20"
            >
              <Plus className="h-4 w-4" />
              {!compactMode ? t("Setup Business", "व्यवसाय जोड़ें") : null}
            </Link>
          </div>
        )}
      </div>

      {/* Bottom Odoo + Groww Company Account Pill */}
      <div className="space-y-2 border-t border-white/10 pt-3">
        <button
          type="button"
          onClick={() => {
            setMobileDrawerOpen(false);
            setSwitcherOpen(true);
          }}
          title={activeBusinessDetails?.business.name ?? "Switch Business"}
          className={`flex w-full items-center rounded-xl bg-white/10 transition-colors hover:bg-white/15 ${
            compactMode ? "justify-center p-2" : "justify-between px-3 py-2.5 text-left"
          }`}
        >
          {compactMode ? (
            <Building2 className="h-4 w-4 text-white" />
          ) : (
            <>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-white">
                  {activeBusinessDetails?.business.name ?? t("Select Account", "खाता चुनें")}
                </p>
                <p className="truncate text-[10px]" style={{ color: "var(--sidebar-muted)" }}>
                  {businesses.length} {t("accounts • Switch", "खाते • बदलें")}
                </p>
              </div>
              <ChevronDown className="h-4 w-4 shrink-0 opacity-80" />
            </>
          )}
        </button>

        {!compactMode ? (
          <Link
            to="/onboarding"
            onClick={() => setMobileDrawerOpen(false)}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/25 py-2 text-[11px] font-semibold text-white/90 transition hover:bg-white/10"
          >
            <Plus className="h-3.5 w-3.5" />
            {t("New Shop / Rental", "नया व्यापार जोड़ें")}
          </Link>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop Collapsible Odoo Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden border-r transition-all duration-200 md:block ${
          collapsed ? "w-[74px]" : "w-64"
        }`}
        style={{ backgroundColor: "var(--sidebar-bg)" }}
      >
        {renderSidebarInner(collapsed)}
      </aside>

      {/* Mobile Slide-Out Odoo Sidebar Drawer */}
      {mobileDrawerOpen ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside
            className="fixed inset-y-0 left-0 z-50 w-72 max-w-[82vw] border-r shadow-2xl"
            style={{ backgroundColor: "var(--sidebar-bg)" }}
          >
            <div className="flex justify-end px-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="h-8 w-8 text-white hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="h-[calc(100%-40px)]">{renderSidebarInner(false)}</div>
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className={`transition-all duration-200 ${collapsed ? "md:pl-[74px]" : "md:pl-64"}`}>
        {/* Slim Odoo Top Action Bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b bg-card/95 px-3 backdrop-blur sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            {/* Mobile Drawer Trigger */}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open menu"
              className="h-9 w-9 md:hidden"
            >
              <Menu className="h-5 w-5" />
            </Button>

            {/* Desktop Expand Trigger when Sidebar Collapsed */}
            {collapsed ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={toggleCollapsed}
                aria-label="Expand sidebar"
                className="hidden h-9 w-9 md:inline-flex"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </Button>
            ) : null}

            {/* Classic Odoo 9-Dot App Launcher Button */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setLauncherOpen(true)}
              className="h-9 rounded-xl px-2.5 text-xs font-bold gap-1.5"
            >
              <LayoutGrid className="h-4 w-4 text-primary" />
              <span className="hidden sm:inline">{t("Apps", "ऐप्स")}</span>
            </Button>

            {/* Odoo Breadcrumb */}
            <div className="hidden items-center gap-1.5 text-xs sm:flex min-w-0">
              <Link to="/app" className="font-semibold text-muted-foreground hover:text-foreground">
                <Layers className="inline h-3.5 w-3.5 mr-1 text-primary" />
                {activeBusinessDetails?.business.name ?? "Upayog"}
              </Link>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <span className="truncate font-bold text-foreground">{currentBreadcrumb}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Groww + Odoo Multi-Business Switcher Pill */}
            <button
              type="button"
              onClick={() => setSwitcherOpen(true)}
              data-testid="groww-shop-switcher"
              className="flex h-9 max-w-[160px] items-center gap-2 rounded-full border bg-background px-2.5 text-left text-xs shadow-sm transition-colors hover:bg-muted/60 sm:max-w-[210px]"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                {activeBusinessDetails ? (
                  <BusinessCategoryIcon
                    code={activeBusinessDetails.business.businessType}
                    className="h-3.5 w-3.5"
                  />
                ) : (
                  <Building2 className="h-3.5 w-3.5" />
                )}
              </span>
              <span className="truncate font-bold text-foreground">
                {activeBusinessDetails?.business.name ?? t("Switch", "बदलें")}
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            </button>

            {activeBusinessDetails ? (
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setQrOpen(true)}
                aria-label={t("Show Counter Pay QR", "पेमेंट QR दिखाएं")}
                title={t("Show Pay QR", "पेमेंट QR")}
                className="hidden h-9 w-9 rounded-full border-indigo-300 bg-indigo-50/70 text-indigo-700 hover:bg-indigo-100 sm:inline-flex"
              >
                <QrCode className="h-4 w-4" />
              </Button>
            ) : null}

            <LanguageToggle compact />

            <div className="hidden sm:block">
              <ThemeToggle />
            </div>

            {canAccessFeature("notifications", activeBusinessDetails) ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("Alerts", "अलर्ट")}
                onClick={() => navigate("/app/notifications")}
                className="relative h-9 w-9 rounded-full"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 ? (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-destructive" />
                ) : null}
              </Button>
            ) : null}

            <button
              type="button"
              onClick={() => setSwitcherOpen(true)}
              aria-label={t("Account menu", "खाता मेनू")}
              className="rounded-full transition-transform hover:scale-105 focus:outline-hidden focus:ring-2 focus:ring-primary"
            >
              <Avatar className="h-8 w-8 border">
                <AvatarFallback className="bg-secondary text-xs font-bold text-primary">
                  {initials}
                </AvatarFallback>
              </Avatar>
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-3.5 pb-24 pt-4 sm:px-6 sm:pt-5 md:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Sticky Bottom Quick Bar */}
      <nav
        aria-label={t("Primary navigation", "मुख्य नेविगेशन")}
        className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/98 backdrop-blur md:hidden"
      >
        <div
          className="grid h-16 items-center px-1"
          style={{
            gridTemplateColumns: `repeat(${mobileBottomApps.length + 1}, minmax(0, 1fr))`
          }}
        >
          {mobileBottomApps.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/app"}
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold transition-colors ${
                    isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`flex h-7 w-10 items-center justify-center rounded-full transition-colors ${
                        isActive ? "bg-secondary text-primary" : ""
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="truncate">{t(item.shortEn, item.shortHi)}</span>
                  </>
                )}
              </NavLink>
            );
          })}

          <button
            type="button"
            onClick={() => setLauncherOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold text-muted-foreground hover:text-foreground"
          >
            <span className="flex h-7 w-10 items-center justify-center rounded-full">
              <LayoutGrid className="h-5 w-5" />
            </span>
            <span>{t("Apps", "ऐप्स")}</span>
          </button>
        </div>
      </nav>

      <OdooAppLauncher open={launcherOpen} onOpenChange={setLauncherOpen} />
      <GrowwAccountSwitcher open={switcherOpen} onOpenChange={setSwitcherOpen} />

      <Dialog open={qrOpen} onOpenChange={setQrOpen}>
        <DialogContent className="max-w-sm rounded-3xl p-4 sm:p-5">
          <DialogHeader>
            <DialogTitle>{t("Receive Payment via QR", "QR से पेमेंट लें")}</DialogTitle>
          </DialogHeader>
          {activeBusinessDetails ? (
            <UpiPaymentQrCard
              editableAmount
              note={`${activeBusinessDetails.business.name} Payment`}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
