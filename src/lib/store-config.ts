import { cache } from "react";
import { prisma } from "./prisma";
import { DEFAULT_STORE_CONFIG, type StoreConfig } from "@/config/store";

let settingsColumnsEnsured = false;

export function invalidateStoreConfigCache() {
  // React cache() deduplicates within a single request; every new request reads fresh StoreSettings across all edge isolates.
}

export async function ensureStoreSettingsColumns() {
  if (settingsColumnsEnsured) return;
  try {
    await prisma.$queryRawUnsafe(
      `SELECT "brandFont", "aboutUsText", "fabricCareText", "termsText" FROM "StoreSettings" LIMIT 1`
    );
    settingsColumnsEnsured = true;
  } catch {
    try {
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "StoreSettings" ADD COLUMN IF NOT EXISTS "brandFont" TEXT NOT NULL DEFAULT 'playfair'`
      );
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "StoreSettings" ADD COLUMN IF NOT EXISTS "aboutUsText" TEXT NOT NULL DEFAULT ''`
      );
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "StoreSettings" ADD COLUMN IF NOT EXISTS "fabricCareText" TEXT NOT NULL DEFAULT ''`
      );
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "StoreSettings" ADD COLUMN IF NOT EXISTS "termsText" TEXT NOT NULL DEFAULT ''`
      );
      settingsColumnsEnsured = true;
    } catch (e) {
      console.warn("ensureStoreSettingsColumns warning:", e);
    }
  }
}

export const getStoreConfig = cache(async (): Promise<StoreConfig> => {
  if (!process.env.DATABASE_URL) {
    return DEFAULT_STORE_CONFIG;
  }

  try {
    await ensureStoreSettingsColumns();
    const row = await prisma.storeSettings.findUnique({
      where: { id: "default" },
    });
    if (!row) {
      return DEFAULT_STORE_CONFIG;
    }

    const navCategories = row.navCategories
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const sampleCodes = row.sampleCodes
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    const resolved: StoreConfig = {
      storeName: row.storeName,
      brandFont:
        !row.brandFont || row.brandFont === "playfair"
          ? "jakarta"
          : row.brandFont,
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
      ownerEmail:
        !row.ownerEmail || row.ownerEmail === "owner@anvi.in"
          ? DEFAULT_STORE_CONFIG.ownerEmail
          : row.ownerEmail,
      supportPhone: row.supportPhone || DEFAULT_STORE_CONFIG.supportPhone,
      gstin: row.gstin,
      aboutUsText: row.aboutUsText || DEFAULT_STORE_CONFIG.aboutUsText,
      fabricCareText: row.fabricCareText || DEFAULT_STORE_CONFIG.fabricCareText,
      termsText: row.termsText || DEFAULT_STORE_CONFIG.termsText,
    };
    return resolved;
  } catch {
    return DEFAULT_STORE_CONFIG;
  }
});
