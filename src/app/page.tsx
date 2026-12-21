import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSeeded, INITIAL_PRODUCTS } from "@/lib/seed";
import { ensureProductSubCategoryColumn } from "@/lib/ensure-product-subcategory";
import { StorefrontClient, type StoreProduct } from "@/components/StorefrontClient";
import { HomeLoadingFallback } from "@/components/HomeLoadingFallback";

async function StorefrontLoader() {
  await connection();

  if (!process.env.DATABASE_URL) {
    const fallbackProducts = INITIAL_PRODUCTS.map((p) => ({
      ...p,
      id: p.itemCode,
    }));
    return <StorefrontClient initialProducts={fallbackProducts} />;
  }

  let loadedProducts: StoreProduct[] = INITIAL_PRODUCTS.map((p) => ({
    ...p,
    id: p.itemCode,
  }));

  try {
    await ensureProductSubCategoryColumn();
    let products;
    try {
      products = await prisma.product.findMany({
        where: { isActive: true, showInCatalog: true },
        orderBy: { itemCode: "asc" },
      });
    } catch {
      // Retry once if Neon compute is waking from sleep
      await new Promise((r) => setTimeout(r, 350));
      products = await prisma.product.findMany({
        where: { isActive: true, showInCatalog: true },
        orderBy: { itemCode: "asc" },
      });
    }

    if (products.length === 0) {
      await ensureSeeded();
      products = await prisma.product.findMany({
        where: { isActive: true, showInCatalog: true },
        orderBy: { itemCode: "asc" },
      });
    }

    loadedProducts = products;
  } catch (err) {
    console.error("Database fallback on HomePage:", err);
  }

  return <StorefrontClient initialProducts={loadedProducts} />;
}

export default function HomePage() {
  return (
    <Suspense fallback={<HomeLoadingFallback />}>
      <StorefrontLoader />
    </Suspense>
  );
}
