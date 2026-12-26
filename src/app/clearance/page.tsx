import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureProductSubCategoryColumn } from "@/lib/ensure-product-subcategory";
import { ClearanceClient } from "@/components/ClearanceClient";
import { HomeLoadingFallback } from "@/components/HomeLoadingFallback";
import type { StoreProduct } from "@/components/StorefrontClient";

async function ClearanceLoader() {
  await connection();
  let products: StoreProduct[] = [];

  if (process.env.DATABASE_URL) {
    try {
      await ensureProductSubCategoryColumn();
      products = await prisma.product.findMany({
        where: { isActive: true, isClearance: true },
        orderBy: { updatedAt: "desc" },
      });
    } catch (err) {
      console.error("ClearancePage DB error:", err);
    }
  }

  return <ClearanceClient products={products} />;
}

export default function ClearancePage() {
  return (
    <Suspense fallback={<HomeLoadingFallback />}>
      <ClearanceLoader />
    </Suspense>
  );
}
