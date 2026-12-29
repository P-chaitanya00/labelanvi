import { cache } from "react";
import { prisma } from "./prisma";
import {
  DEFAULT_CATEGORY_SHIPPING_RATES,
  DEFAULT_STORE_CONFIG,
  type CategoryShippingRatesMap,
  type StoreConfig,
} from "@/config/store";

let settingsColumnsEnsured = false;

export function invalidateStoreConfigCache() {
  // React cache() deduplicates within a single request; every new request reads fresh StoreSettings across all edge isolates.
}

export async function ensureStoreSettingsColumns() {
  if (settingsColumnsEnsured) return;
  try {
    await prisma.$queryRawUnsafe(
      `SELECT "brandFont", "aboutUsText", "fabricCareText", "termsText", "shippingDescription", "deliveryDescription", "returnsDescription", "shippingRatesJson" FROM "StoreSettings" LIMIT 1`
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
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "StoreSettings" ADD COLUMN IF NOT EXISTS "shippingDescription" TEXT NOT NULL DEFAULT ''`
      );
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "StoreSettings" ADD COLUMN IF NOT EXISTS "deliveryDescription" TEXT NOT NULL DEFAULT ''`
      );
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "StoreSettings" ADD COLUMN IF NOT EXISTS "returnsDescription" TEXT NOT NULL DEFAULT ''`
      );
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "StoreSettings" ADD COLUMN IF NOT EXISTS "shippingRatesJson" TEXT NOT NULL DEFAULT ''`
      );
      settingsColumnsEnsured = true;
    } catch (e) {
      console.warn("ensureStoreSettingsColumns warning:", e);
    }
  }
}

function parseShippingRatesJson(raw?: string | null): CategoryShippingRatesMap {
  if (!raw || !raw.trim()) return DEFAULT_CATEGORY_SHIPPING_RATES;
  try {
    const parsed = JSON.parse(raw) as Record<string, Record<string, unknown>>;
    const merged: CategoryShippingRatesMap = { ...DEFAULT_CATEGORY_SHIPPING_RATES };
    for (const [cat, vals] of Object.entries(parsed)) {
      if (vals && typeof vals === "object") {
        const def = DEFAULT_CATEGORY_SHIPPING_RATES[cat] || {
          HYD: 80,
          AP_TS: 100,
          METRO: 120,
          NON_METRO: 140,
        };
        merged[cat] = {
          HYD: Number.isFinite(Number(vals.HYD)) ? Number(vals.HYD) : def.HYD,
          AP_TS: Number.isFinite(Number(vals.AP_TS)) ? Number(vals.AP_TS) : def.AP_TS,
          METRO: Number.isFinite(Number(vals.METRO)) ? Number(vals.METRO) : def.METRO,
          NON_METRO: Number.isFinite(Number(vals.NON_METRO))
            ? Number(vals.NON_METRO)
            : def.NON_METRO,
        };
      }
    }
    return merged;
  } catch {
    return DEFAULT_CATEGORY_SHIPPING_RATES;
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

    const rawCats = row.navCategories
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const navCategories = Array.from(
      new Set([
        ...(rawCats.length > 0 ? rawCats : DEFAULT_STORE_CONFIG.navCategories),
        "New Arrivals",
        "Jewellery",
      ])
    );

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
      shippingDescription:
        row.shippingDescription || DEFAULT_STORE_CONFIG.shippingDescription,
      deliveryDescription:
        row.deliveryDescription || DEFAULT_STORE_CONFIG.deliveryDescription,
      returnsDescription:
        row.returnsDescription || DEFAULT_STORE_CONFIG.returnsDescription,
      shippingRates: parseShippingRatesJson(row.shippingRatesJson),
    };
    return resolved;
  } catch {
    return DEFAULT_STORE_CONFIG;
  }
});
