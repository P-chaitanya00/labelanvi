import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { INITIAL_PRODUCTS } from "@/lib/seed";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://labelanvi.com";
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${baseUrl}/clearance`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/fabric-care`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/policies`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/terms`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${baseUrl}/track`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
  ];

  try {
    const products = await prisma.product.findMany({
      where: { isActive: true },
      select: { itemCode: true, updatedAt: true },
      take: 500,
    });

    const productRoutes: MetadataRoute.Sitemap = products.map((p) => ({
      url: `${baseUrl}/products/${encodeURIComponent(p.itemCode)}`,
      lastModified: p.updatedAt,
      changeFrequency: "weekly",
      priority: 0.8,
    }));

    return [...staticRoutes, ...productRoutes];
  } catch {
    return [
      ...staticRoutes,
      ...INITIAL_PRODUCTS.map((p) => ({
        url: `${baseUrl}/products/${encodeURIComponent(p.itemCode)}`,
        lastModified: now,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      })),
    ];
  }
}
