import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ensureSeeded, INITIAL_PRODUCTS } from "@/lib/seed";
import { ensureProductSubCategoryColumn } from "@/lib/ensure-product-subcategory";
import { ProductDetailClient } from "@/components/ProductDetailClient";

async function ProductDetailLoader({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  await connection();
  const { code } = await params;
  const decodedCode = decodeURIComponent(code).trim().toUpperCase();

  let product = null;
  try {
    await ensureProductSubCategoryColumn();
    product = await prisma.product.findFirst({
      where: {
        OR: [{ itemCode: decodedCode }, { slug: code.toLowerCase() }],
        isActive: true,
      },
    });
    if (!product) {
      await ensureSeeded();
      product = await prisma.product.findFirst({
        where: {
          OR: [{ itemCode: decodedCode }, { slug: code.toLowerCase() }],
          isActive: true,
        },
      });
    }
  } catch (err) {
    console.error("Database fallback on ProductDetailPage:", err);
    const fallback = INITIAL_PRODUCTS.find(
      (p) =>
        p.itemCode === decodedCode || p.slug === code.toLowerCase()
    );
    if (fallback) {
      product = { ...fallback, id: fallback.itemCode };
    }
  }

  if (!product) {
    notFound();
  }

  return <ProductDetailClient product={product} />;
}

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] text-sm text-[var(--text-secondary)]">
          Loading piece...
        </div>
      }
    >
      <ProductDetailLoader params={params} />
    </Suspense>
  );
}
