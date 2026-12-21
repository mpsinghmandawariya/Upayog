import {
  BUSINESS_CATEGORIES,
  BUSINESS_ROLES,
  BusinessCategoryCode,
  MEASUREMENT_UNITS,
  PAYMENT_MODES,
  PLATFORM_PHASES,
  RENTAL_ASSET_CATEGORIES
} from "../../config/businessCatalog";

export function getPlatformMetadata(category?: BusinessCategoryCode) {
  const categories = category
    ? BUSINESS_CATEGORIES.filter((item) => item.code === category)
    : BUSINESS_CATEGORIES;

  return {
    platformName: "Upayog",
    apiVersion: "v1",
    architecture: "multi-tenant-modular-monolith",
    financialPrecision: "integer-paise",
    businessCategories: categories,
    roles: BUSINESS_ROLES,
    measurementUnits: MEASUREMENT_UNITS,
    paymentModes: PAYMENT_MODES,
    rentalAssetCategories: RENTAL_ASSET_CATEGORIES,
    roadmapPhases: PLATFORM_PHASES
  };
}
