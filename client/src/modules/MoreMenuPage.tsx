import { useState } from "react";
import {
  Bell,
  BookOpen,
  Building2,
  ChevronRight,
  Coins,
  CreditCard,
  Gem,
  Layers,
  LogOut,
  Package,
  Palette,
  PlusCircle,
  Receipt,
  Settings,
  ShieldAlert,
  ShoppingBag,
  User,
  UserCheck,
  Users
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { BusinessCategoryIcon } from "@/components/common/BusinessCategoryIcon";
import { GrowwAccountSwitcher } from "@/components/common/GrowwAccountSwitcher";
import { LanguageToggle } from "@/components/common/LanguageToggle";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { canAccessFeature, getBusinessLane, type FeatureKey } from "@/utils/accessControl";

interface MenuRowItem {
  to: string;
  feature?: FeatureKey;
  labelEn: string;
  labelHi: string;
  subEn: string;
  subHi: string;
  icon: typeof Package;
}

export function MoreMenuPage() {
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const navigate = useNavigate();
  const { user, activeBusinessDetails, businesses, logout } = useAuth();
  const { t } = useLanguage();

  const lane = getBusinessLane(activeBusinessDetails?.business.businessType);

  const workItems: MenuRowItem[] = [
    ...(lane === "RENTAL"
      ? [
          {
            to: "/app/rental",
            feature: "rental" as FeatureKey,
            labelEn: "Properties, Items & Tenants",
            labelHi: "मकान, वाहन और किरायेदार",
            subEn: "Manage houses, shops, vehicles & rent months",
            subHi: "मकान, दुकान, गाड़ी और हर महीने का किराया देखें",
            icon: Building2
          },
          {
            to: "/app/payments",
            feature: "payments" as FeatureKey,
            labelEn: "Rent Receipts & Payments",
            labelHi: "किराया रसीद और पेमेंट",
            subEn: "View collected rent via Cash, UPI & Bank",
            subHi: "नकद, UPI और बैंक से मिला किराया देखें",
            icon: CreditCard
          },
          {
            to: "/app/notifications",
            feature: "notifications" as FeatureKey,
            labelEn: "Rent Due Reminders",
            labelHi: "किराया अलर्ट और रिमाइंडर",
            subEn: "See upcoming due dates and notify tenants",
            subHi: "किराया तारीख और बकाया अलर्ट देखें",
            icon: Bell
          }
        ]
      : []),
    ...(lane === "GOLD_LOAN"
      ? [
          {
            to: "/app/gold-loans",
            feature: "gold_loans" as FeatureKey,
            labelEn: "Gold Loans & Pledged Gold",
            labelHi: "गोल्ड लोन और गिरवी सोना",
            subEn: "Manage loans, monthly interest & release gold",
            subHi: "नया लोन, मासिक ब्याज और सोना वापसी देखें",
            icon: Coins
          },
          {
            to: "/app/payments",
            feature: "payments" as FeatureKey,
            labelEn: "Loan Payment History",
            labelHi: "लोन भुगतान और रसीद",
            subEn: "Interest & principal receipts",
            subHi: "ब्याज व मूलधन जमा की सभी रसीदें",
            icon: CreditCard
          },
          {
            to: "/app/notifications",
            feature: "notifications" as FeatureKey,
            labelEn: "Due Date Alerts",
            labelHi: "ब्याज तारीख अलर्ट",
            subEn: "Check upcoming and overdue loan payments",
            subHi: "ब्याज और लोन बकाया की सूचना देखें",
            icon: Bell
          }
        ]
      : []),
    ...(lane === "SHOP" || lane === "JEWELLERY"
      ? [
          {
            to: "/app/sales",
            feature: "sales" as FeatureKey,
            labelEn: "Bills & WhatsApp Receipts",
            labelHi: "बिल और व्हाट्सऐप रसीद",
            subEn: "Create bills and view past invoices",
            subHi: "नया बिल बनाएं और पुराने बिल देखें",
            icon: Receipt
          },
          {
            to: "/app/inventory",
            feature: "inventory" as FeatureKey,
            labelEn: "Stock & Items",
            labelHi: "सामान और स्टॉक",
            subEn: "Add items, prices & check low stock",
            subHi: "नया सामान जोड़ें और कम स्टॉक देखें",
            icon: Package
          },
          ...(lane === "JEWELLERY"
            ? [
                {
                  to: "/app/jewellery",
                  feature: "jewellery" as FeatureKey,
                  labelEn: "Gold Rates & Catalogue",
                  labelHi: "सोने का भाव और कैटलॉग",
                  subEn: "Set daily 22K/24K rate & share ornaments",
                  subHi: "रोज़ का रेट बदलें और डिज़ाइन भेजें",
                  icon: Gem
                }
              ]
            : []),
          {
            to: "/app/purchases",
            feature: "purchases" as FeatureKey,
            labelEn: "Purchase Bills",
            labelHi: "खरीदारी के बिल",
            subEn: "Record stock bought from suppliers",
            subHi: "सप्लायर से खरीदा गया सामान लिखें",
            icon: ShoppingBag
          },
          {
            to: "/app/parties",
            feature: "parties" as FeatureKey,
            labelEn: "Customers & Suppliers",
            labelHi: "ग्राहक और सप्लायर",
            subEn: "Collect udhar & view party account books",
            subHi: "उधार वसूलें और खाता बही देखें",
            icon: Users
          },
          {
            to: "/app/payments",
            feature: "payments" as FeatureKey,
            labelEn: "Payments & Receipts",
            labelHi: "पेमेंट और रसीद",
            subEn: "Cash, UPI, bank & payment history",
            subHi: "नकद, UPI और पुराने पेमेंट देखें",
            icon: CreditCard
          },
          {
            to: "/app/accounting",
            feature: "accounting" as FeatureKey,
            labelEn: "GST & Account Book",
            labelHi: "GST और हिसाब किताब",
            subEn: "Tax summary, profit-loss & Excel/PDF export",
            subHi: "GST रिपोर्ट, मुनाफा और डाउनलोड",
            icon: BookOpen
          },
          {
            to: "/app/notifications",
            feature: "notifications" as FeatureKey,
            labelEn: "Reminders & Alerts",
            labelHi: "अलर्ट और रिमाइंडर",
            subEn: "Low stock and pending payment alerts",
            subHi: "कम स्टॉक और बकाया की सूचनाएं",
            icon: Bell
          }
        ]
      : []),
    {
      to: "/app/team",
      feature: "team" as FeatureKey,
      labelEn: "Staff & Permissions",
      labelHi: "स्टाफ और अधिकार",
      subEn:
        lane === "RENTAL"
          ? "Add managers or rent collectors"
          : lane === "GOLD_LOAN"
            ? "Add branch staff and loan managers"
            : "Add cashiers, salesmen & inventory staff",
      subHi:
        lane === "RENTAL"
          ? "मैनेजर या किराया सहायक जोड़ें"
          : lane === "GOLD_LOAN"
            ? "लोन स्टाफ जोड़ें और अधिकार तय करें"
            : "सेल्समैन, कैशियर व स्टाफ जोड़ें",
      icon: UserCheck
    }
  ];

  const visibleWorkItems = workItems.filter(
    (item) => !item.feature || canAccessFeature(item.feature, activeBusinessDetails)
  );

  const accountItems: MenuRowItem[] = [
    {
      to: "/onboarding",
      labelEn: "Add New Shop or Rental",
      labelHi: "नई दुकान या किराया जोड़ें",
      subEn: "Enroll another shop, jewellery or rental account",
      subHi: "नया व्यापार या किराया खाता शुरू करें",
      icon: PlusCircle
    },
    {
      to: "/app/settings",
      feature: "settings",
      labelEn:
        lane === "RENTAL"
          ? "Property & Rental Settings"
          : lane === "GOLD_LOAN"
            ? "Loan Account Settings"
            : "Shop & Invoice Settings",
      labelHi:
        lane === "RENTAL"
          ? "प्रॉपर्टी और किराया सेटिंग्स"
          : lane === "GOLD_LOAN"
            ? "लोन खाता सेटिंग्स"
            : "दुकान और बिल सेटिंग्स",
      subEn: "Edit name, address, phone & invoice rules",
      subHi: "नाम, पता, नंबर और बिल नियम बदलें",
      icon: Settings
    },
    {
      to: "/app/billing",
      feature: "billing",
      labelEn: "Subscription & Plan",
      labelHi: "प्लान और बिलिंग",
      subEn: "View plan limits & upgrade",
      subHi: "प्लान की सीमा देखें और अपग्रेड करें",
      icon: Layers
    },
    {
      to: "/app/profile",
      labelEn: "My Profile & Password",
      labelHi: "मेरी प्रोफ़ाइल और पासवर्ड",
      subEn: "Update name, phone & login password",
      subHi: "नाम, नंबर और पासवर्ड बदलें",
      icon: User
    },
    {
      to: "/design-system",
      labelEn: "Colour Themes",
      labelHi: "रंग और थीम",
      subEn: "View colour design for each business",
      subHi: "हर व्यवसाय के रंग देखें",
      icon: Palette
    }
  ];

  const visibleAccountItems = accountItems.filter(
    (item) => !item.feature || canAccessFeature(item.feature, activeBusinessDetails)
  );

  const handleLogout = async () => {
    await logout();
    toast.success(t("Signed out safely", "आप सुरक्षित लॉगआउट हो गए"));
    navigate("/login");
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-8">
      {/* Top Groww-Style Profile & Active Switch Card */}
      <Card className="overflow-hidden rounded-2xl border bg-card">
        <CardContent className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                {activeBusinessDetails ? (
                  <BusinessCategoryIcon
                    code={activeBusinessDetails.business.businessType}
                    className="h-6 w-6"
                  />
                ) : (
                  <Building2 className="h-6 w-6" />
                )}
              </div>
              <div>
                <p className="text-base font-bold leading-tight">
                  {activeBusinessDetails?.business.name ?? user?.fullName}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <span>{user?.fullName}</span>
                  {activeBusinessDetails ? (
                    <Badge variant="secondary" className="rounded-full text-[10px]">
                      {activeBusinessDetails.membership.roleName}
                    </Badge>
                  ) : null}
                  <span>• {businesses.length} {t("accounts", "खाते")}</span>
                </div>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSwitcherOpen(true)}
              className="h-10 rounded-full px-4 font-semibold"
            >
              {t("Switch Account", "खाता बदलें")}
            </Button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </CardContent>
      </Card>

      {/* Strictly Role & Business-Category Scoped Tools */}
      {visibleWorkItems.length > 0 ? (
        <div className="space-y-2">
          <p className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {lane === "RENTAL"
              ? t("Your Rental Features", "किराये की सुविधाएं")
              : lane === "GOLD_LOAN"
                ? t("Your Gold Loan Features", "गोल्ड लोन सुविधाएं")
                : t("Your Shop Features", "दुकान की सुविधाएं")}
          </p>
          <Card className="divide-y overflow-hidden rounded-2xl border">
            {visibleWorkItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="flex min-h-[60px] items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/50"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {t(item.labelEn, item.labelHi)}
                      </p>
                      <p className="text-xs text-muted-foreground">{t(item.subEn, item.subHi)}</p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              );
            })}
          </Card>
        </div>
      ) : null}

      {/* Account & Settings */}
      <div className="space-y-2">
        <p className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {t("Account & Settings", "खाता और सेटिंग्स")}
        </p>
        <Card className="divide-y overflow-hidden rounded-2xl border">
          {visibleAccountItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="flex min-h-[60px] items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/50"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {t(item.labelEn, item.labelHi)}
                    </p>
                    <p className="text-xs text-muted-foreground">{t(item.subEn, item.subHi)}</p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </Link>
            );
          })}

          {user?.isPlatformSuperAdmin ? (
            <Link
              to="/app/admin"
              className="flex min-h-[60px] items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/50"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {t("Super-Admin Portal", "सुपर-एडमिन पोर्टल")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t("Platform users & plans", "प्लेटफ़ॉर्म उपयोगकर्ता और प्लान")}
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>
          ) : null}
        </Card>
      </div>

      <Button
        type="button"
        variant="outline"
        onClick={() => void handleLogout()}
        className="h-12 w-full rounded-2xl border-destructive/30 text-destructive hover:bg-destructive/10 gap-2"
      >
        <LogOut className="h-4 w-4" />
        {t("Sign Out", "लॉगआउट करें")}
      </Button>

      <GrowwAccountSwitcher open={switcherOpen} onOpenChange={setSwitcherOpen} />
    </div>
  );
}
