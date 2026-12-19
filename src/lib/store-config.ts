import { prisma } from "./prisma";
import { DEFAULT_STORE_CONFIG, type StoreConfig } from "@/config/store";

export async function getStoreConfig(): Promise<StoreConfig> {
  if (!process.env.DATABASE_URL) {
    return DEFAULT_STORE_CONFIG;
  }
  try {
    const row = await prisma.storeSettings.findUnique({
      where: { id: "default" },
    });
    if (!row) return DEFAULT_STORE_CONFIG;

    const navCategories = row.navCategories
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const sampleCodes = row.sampleCodes
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    return {
      storeName: row.storeName,
      tagline: row.tagline,
      announcementText: row.announcementText,
      heroTitle: row.heroTitle,
      heroHighlight: row.heroHighlight,
      heroSubtitle: row.heroSubtitle,
      heroImageUrl: row.heroImageUrl,
      heroItemCode: row.heroItemCode,
      heroItemLabel: row.heroItemLabel,
      navCategories:
        navCategories.length > 0
          ? navCategories
          : DEFAULT_STORE_CONFIG.navCategories,
      sampleCodes:
        sampleCodes.length > 0 ? sampleCodes : DEFAULT_STORE_CONFIG.sampleCodes,
      primaryColor: row.primaryColor,
      accentColor: row.accentColor,
      bannerBgColor: row.bannerBgColor,
      freeShippingPaise: row.freeShippingPaise,
      standardShippingPaise: row.standardShippingPaise,
      ownerEmail: row.ownerEmail,
      supportPhone: row.supportPhone,
      gstin: row.gstin,
    };
  } catch {
    return DEFAULT_STORE_CONFIG;
  }
}
