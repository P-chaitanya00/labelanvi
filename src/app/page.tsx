import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSeeded, INITIAL_PRODUCTS } from "@/lib/seed";
import { StorefrontClient } from "@/components/StorefrontClient";

async function StorefrontLoader() {
  await connection();

  if (!process.env.DATABASE_URL) {
    const fallbackProducts = INITIAL_PRODUCTS.map((p) => ({
      ...p,
      id: p.itemCode,
    }));
    return <StorefrontClient initialProducts={fallbackProducts} />;
  }

  try {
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

    return <StorefrontClient initialProducts={products} />;
  } catch (err) {
    console.error("Database fallback on HomePage:", err);
    const fallbackProducts = INITIAL_PRODUCTS.map((p) => ({
      ...p,
      id: p.itemCode,
    }));
    return <StorefrontClient initialProducts={fallbackProducts} />;
  }
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)]">
          <img
            src="/brand/label-anvi-logo-green.png"
            alt="Label Anvi"
            className="h-auto w-24 object-contain sm:w-32"
          />
        </div>
      }
    >
      <StorefrontLoader />
    </Suspense>
  );
}
