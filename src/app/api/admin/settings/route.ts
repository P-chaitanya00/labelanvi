import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/auth";
import {
  ensureStoreSettingsColumns,
  getStoreConfig,
  invalidateStoreConfigCache,
} from "@/lib/store-config";

const SettingsSchema = z.object({
  storeName: z.string().trim().min(2).max(80),
  brandFont: z.string().trim().max(40).optional().default("playfair"),
  tagline: z.string().trim().min(2).max(200),
  announcementText: z.string().trim().max(200),
  heroTitle: z.string().trim().min(2).max(120),
  heroHighlight: z.string().trim().max(80),
  heroSubtitle: z.string().trim().min(4).max(400),
  heroImageUrl: z.string().trim().min(1),
  heroItemCode: z.string().trim().min(1).max(40),
  heroItemLabel: z.string().trim().min(1).max(120),
  navCategories: z.string().trim().min(1).max(300),
  sampleCodes: z.string().trim().max(200),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use hex color e.g. #B68A35"),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use hex color e.g. #B68A35"),
  bannerBgColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use hex color e.g. #FAF7F0"),
  freeShippingRupees: z.number().min(0).max(100000),
  standardShippingRupees: z.number().min(0).max(10000),
  ownerEmail: z.string().trim().email(),
  supportPhone: z.string().trim().max(30).optional().default(""),
  gstin: z.string().trim().max(20).optional().default(""),
  aboutUsText: z.string().trim().max(4000).optional().default(""),
  fabricCareText: z.string().trim().max(4000).optional().default(""),
  termsText: z.string().trim().max(6000).optional().default(""),
  shippingDescription: z.string().trim().max(2000).optional().default(""),
  deliveryDescription: z.string().trim().max(2000).optional().default(""),
  returnsDescription: z.string().trim().max(2000).optional().default(""),
  shippingRatesJson: z.string().trim().max(4000).optional().default(""),
});

export async function GET() {
  const config = await getStoreConfig();
  return NextResponse.json({ config });
}

export async function PUT(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await ensureStoreSettingsColumns();
    const body = await req.json();
    const parsed = SettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid settings" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    await prisma.storeSettings.upsert({
      where: { id: "default" },
      update: {
        storeName: d.storeName,
        brandFont: d.brandFont,
        tagline: d.tagline,
        announcementText: d.announcementText,
        heroTitle: d.heroTitle,
        heroHighlight: d.heroHighlight,
        heroSubtitle: d.heroSubtitle,
        heroImageUrl: d.heroImageUrl,
        heroItemCode: d.heroItemCode.toUpperCase(),
        heroItemLabel: d.heroItemLabel,
        navCategories: d.navCategories,
        sampleCodes: d.sampleCodes,
        primaryColor: d.primaryColor,
        accentColor: d.accentColor,
        bannerBgColor: d.bannerBgColor,
        freeShippingPaise: Math.round(d.freeShippingRupees * 100),
        standardShippingPaise: Math.round(d.standardShippingRupees * 100),
        ownerEmail: d.ownerEmail,
        supportPhone: d.supportPhone,
        gstin: d.gstin,
        aboutUsText: d.aboutUsText,
        fabricCareText: d.fabricCareText,
        termsText: d.termsText,
        shippingDescription: d.shippingDescription,
        deliveryDescription: d.deliveryDescription,
        returnsDescription: d.returnsDescription,
        shippingRatesJson: d.shippingRatesJson,
      },
      create: {
        id: "default",
        storeName: d.storeName,
        brandFont: d.brandFont,
        tagline: d.tagline,
        announcementText: d.announcementText,
        heroTitle: d.heroTitle,
        heroHighlight: d.heroHighlight,
        heroSubtitle: d.heroSubtitle,
        heroImageUrl: d.heroImageUrl,
        heroItemCode: d.heroItemCode.toUpperCase(),
        heroItemLabel: d.heroItemLabel,
        navCategories: d.navCategories,
        sampleCodes: d.sampleCodes,
        primaryColor: d.primaryColor,
        accentColor: d.accentColor,
        bannerBgColor: d.bannerBgColor,
        freeShippingPaise: Math.round(d.freeShippingRupees * 100),
        standardShippingPaise: Math.round(d.standardShippingRupees * 100),
        ownerEmail: d.ownerEmail,
        supportPhone: d.supportPhone,
        gstin: d.gstin,
        aboutUsText: d.aboutUsText,
        fabricCareText: d.fabricCareText,
        termsText: d.termsText,
        shippingDescription: d.shippingDescription,
        deliveryDescription: d.deliveryDescription,
        returnsDescription: d.returnsDescription,
        shippingRatesJson: d.shippingRatesJson,
      },
    });

    invalidateStoreConfigCache();
    revalidatePath("/", "layout");
    const config = await getStoreConfig();
    return NextResponse.json({ config });
  } catch (err) {
    console.error("Save store settings error:", err);
    return NextResponse.json(
      { error: "Failed to save store settings" },
      { status: 500 }
    );
  }
}
