import {
  Building2,
  Coins,
  Gem,
  Hammer,
  Layers,
  Pill,
  Shirt,
  ShoppingBasket,
  Smartphone,
  Truck,
  Zap,
  type LucideIcon
} from "lucide-react";

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  TEXTILE: Shirt,
  GROCERY: ShoppingBasket,
  HARDWARE: Hammer,
  ELECTRICAL: Zap,
  MOBILE: Smartphone,
  MEDICAL: Pill,
  JEWELLERY: Gem,
  WHOLESALE: Truck,
  GOLD_LOAN: Coins,
  RENTAL: Building2,
  OTHER: Layers
};

export function BusinessCategoryIcon({
  code,
  className = "h-5 w-5"
}: {
  code: string;
  className?: string;
}) {
  const Icon = CATEGORY_ICONS[code] ?? Layers;
  return <Icon className={className} />;
}
