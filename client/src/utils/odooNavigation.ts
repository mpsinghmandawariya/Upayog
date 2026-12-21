import {
  Bell,
  BookOpen,
  Building2,
  Coins,
  CreditCard,
  Gem,
  Home,
  Layers,
  Package,
  Receipt,
  Settings,
  ShoppingBag,
  UserCheck,
  Users,
  type LucideIcon
} from "lucide-react";
import type { ActiveBusinessDetails } from "@/types/domain";
import { canAccessFeature, getBusinessLane, type FeatureKey } from "@/utils/accessControl";

export type NavSectionKey = "WORK" | "PEOPLE_MONEY" | "SYSTEM";

export interface OdooAppItem {
  feature: FeatureKey;
  to: string;
  section: NavSectionKey;
  icon: LucideIcon;
  titleEn: string;
  titleHi: string;
  shortEn: string;
  shortHi: string;
  descEn: string;
  descHi: string;
  squircleClass: string;
}

export function getOdooAppCatalog(details: ActiveBusinessDetails | null): OdooAppItem[] {
  const lane = getBusinessLane(details?.business.businessType);

  const items: OdooAppItem[] = [
    {
      feature: "dashboard",
      to: "/app",
      section: "WORK",
      icon: Home,
      titleEn: "Home & Apps",
      titleHi: "होम व ऐप्स",
      shortEn: "Home",
      shortHi: "होम",
      descEn: "Summary, quick apps & counter QR",
      descHi: "सारांश, सभी ऐप व पेमेंट QR",
      squircleClass: "bg-slate-700 text-white"
    },
    ...(lane === "SHOP" || lane === "JEWELLERY"
      ? [
          {
            feature: "sales" as FeatureKey,
            to: "/app/sales",
            section: "WORK" as NavSectionKey,
            icon: Receipt,
            titleEn: lane === "JEWELLERY" ? "Jewellery POS" : "Point of Sale",
            titleHi: "बिक्री और बिल",
            shortEn: "POS Bill",
            shortHi: "बिल",
            descEn: "Make bills, GST, UPI QR & WhatsApp",
            descHi: "बिल बनाएं, UPI QR और व्हाट्सऐप",
            squircleClass: "bg-emerald-600 text-white"
          },
          {
            feature: "inventory" as FeatureKey,
            to: "/app/inventory",
            section: "WORK" as NavSectionKey,
            icon: Package,
            titleEn: "Inventory & Photos",
            titleHi: "सामान व फोटो",
            shortEn: "Stock",
            shortHi: "स्टॉक",
            descEn: "Add items with photos & adjust stock",
            descHi: "फोटो जोड़ें और स्टॉक गिनें",
            squircleClass: "bg-amber-500 text-white"
          }
        ]
      : []),
    ...(lane === "JEWELLERY"
      ? [
          {
            feature: "jewellery" as FeatureKey,
            to: "/app/jewellery",
            section: "WORK" as NavSectionKey,
            icon: Gem,
            titleEn: "Rates & Catalogue",
            titleHi: "भाव और कैटलॉग",
            shortEn: "Jewellery",
            shortHi: "ज्वेलरी",
            descEn: "22K/24K daily rates & ornament designs",
            descHi: "आज का भाव, गहने फोटो व कैटलॉग",
            squircleClass: "bg-rose-700 text-white"
          }
        ]
      : []),
    ...(lane === "GOLD_LOAN"
      ? [
          {
            feature: "gold_loans" as FeatureKey,
            to: "/app/gold-loans",
            section: "WORK" as NavSectionKey,
            icon: Coins,
            titleEn: "Gold Loans",
            titleHi: "गोल्ड लोन",
            shortEn: "Loans",
            shortHi: "लोन",
            descEn: "Pledged gold photos, KYC & interest",
            descHi: "गिरवी सोना, फोटो और मासिक ब्याज",
            squircleClass: "bg-purple-700 text-white"
          }
        ]
      : []),
    ...(lane === "RENTAL"
      ? [
          {
            feature: "rental" as FeatureKey,
            to: "/app/rental",
            section: "WORK" as NavSectionKey,
            icon: Building2,
            titleEn: "Rentals & Assets",
            titleHi: "किराया व प्रॉपर्टी",
            shortEn: "Rentals",
            shortHi: "किराया",
            descEn: "Houses, vehicles, tenants & rent QR",
            descHi: "मकान, गाड़ी, किरायेदार व QR",
            squircleClass: "bg-emerald-700 text-white"
          }
        ]
      : []),
    ...(lane === "SHOP" || lane === "JEWELLERY"
      ? [
          {
            feature: "purchases" as FeatureKey,
            to: "/app/purchases",
            section: "WORK" as NavSectionKey,
            icon: ShoppingBag,
            titleEn: "Purchases",
            titleHi: "माल खरीदें",
            shortEn: "Purchase",
            shortHi: "खरीद",
            descEn: "Supplier purchase bills & stock-in",
            descHi: "सप्लायर बिल दर्ज कर माल बढ़ाएं",
            squircleClass: "bg-orange-600 text-white"
          },
          {
            feature: "parties" as FeatureKey,
            to: "/app/parties",
            section: "PEOPLE_MONEY" as NavSectionKey,
            icon: Users,
            titleEn: "Customers & Vendors",
            titleHi: "ग्राहक व सप्लायर",
            shortEn: "Parties",
            shortHi: "ग्राहक",
            descEn: "Udhar balances & account ledgers",
            descHi: "उधार वसूली व खाता बही",
            squircleClass: "bg-cyan-600 text-white"
          }
        ]
      : []),
    {
      feature: "payments",
      to: "/app/payments",
      section: "PEOPLE_MONEY",
      icon: CreditCard,
      titleEn: lane === "RENTAL" ? "Rent Receipts" : lane === "GOLD_LOAN" ? "Loan Receipts" : "Payments",
      titleHi: lane === "RENTAL" ? "किराया रसीद" : lane === "GOLD_LOAN" ? "लोन रसीद" : "पेमेंट व रसीद",
      shortEn: "Payments",
      shortHi: "पेमेंट",
      descEn: "Cash, UPI & bank receipts history",
      descHi: "नकद, UPI व बैंक भुगतान इतिहास",
      squircleClass: "bg-indigo-600 text-white"
    },
    ...(lane === "SHOP" || lane === "JEWELLERY"
      ? [
          {
            feature: "accounting" as FeatureKey,
            to: "/app/accounting",
            section: "PEOPLE_MONEY" as NavSectionKey,
            icon: BookOpen,
            titleEn: "Accounting & GST",
            titleHi: "हिसाब व GST",
            shortEn: "Accounts",
            shortHi: "हिसाब",
            descEn: "Profit & loss, ledger & GST export",
            descHi: "मुनाफा-नुकसान व GST डाउनलोड",
            squircleClass: "bg-teal-600 text-white"
          }
        ]
      : []),
    {
      feature: "team",
      to: "/app/team",
      section: "PEOPLE_MONEY",
      icon: UserCheck,
      titleEn: "Staff & Attendance",
      titleHi: "स्टाफ व हाज़िरी",
      shortEn: "Attendance",
      shortHi: "हाज़िरी",
      descEn: "Daily roll call, check-in & roles",
      descHi: "रोज़ की हाज़िरी और स्टाफ अधिकार",
      squircleClass: "bg-rose-600 text-white"
    },
    {
      feature: "notifications",
      to: "/app/notifications",
      section: "PEOPLE_MONEY",
      icon: Bell,
      titleEn: "Alerts & Reminders",
      titleHi: "अलर्ट व रिमाइंडर",
      shortEn: "Alerts",
      shortHi: "अलर्ट",
      descEn:
        lane === "RENTAL"
          ? "Rent due & expiry alerts"
          : lane === "GOLD_LOAN"
            ? "Loan interest due alerts"
            : "Low stock & due bill alerts",
      descHi: "बकाया तारीख और ज़रूरी अलर्ट",
      squircleClass: "bg-amber-600 text-white"
    },
    {
      feature: "settings",
      to: "/app/settings",
      section: "SYSTEM",
      icon: Settings,
      titleEn: "Settings & UPI QR",
      titleHi: "सेटिंग्स व UPI QR",
      shortEn: "Settings",
      shortHi: "सेटिंग",
      descEn: "Configure UPI ID, address & branches",
      descHi: "UPI ID, पता व ब्रांच बदलें",
      squircleClass: "bg-zinc-600 text-white"
    },
    {
      feature: "billing",
      to: "/app/billing",
      section: "SYSTEM",
      icon: Layers,
      titleEn: "Plan & Billing",
      titleHi: "प्लान व बिलिंग",
      shortEn: "Plan",
      shortHi: "प्लान",
      descEn: "Manage SaaS plan & workspace limits",
      descHi: "सब्सक्रिप्शन प्लान व सीमा देखें",
      squircleClass: "bg-stone-600 text-white"
    }
  ];

  return items.filter((item) => canAccessFeature(item.feature, details));
}
