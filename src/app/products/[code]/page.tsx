import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ensureSeeded, INITIAL_PRODUCTS } from "@/lib/seed";
import { ensureProductSubCategoryColumn } from "@/lib/ensure-product-subcategory";
import { ProductDetailClient } from "@/components/ProductDetailClient";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const decodedCode = decodeURIComponent(code).trim().toUpperCase();
  try {
    await ensureProductSubCategoryColumn();
    const product = await prisma.product.findFirst({
      where: {
        OR: [{ itemCode: decodedCode }, { slug: code.toLowerCase() }],
        isActive: true,
      },
      select: { name: true, description: true, category: true, itemCode: true, imageUrl: true },
    });
    if (product) {
      const ogImage = product.imageUrl.startsWith("http") || product.imageUrl.startsWith("/")
        ? product.imageUrl
        : "/brand/label-anvi-logo-gold.png";
      return {
        title: `${product.name} (${product.itemCode})`,
        description: product.description.slice(0, 155),
        openGraph: {
          title: `${product.name} | Label Anvi`,
          description: product.description.slice(0, 155),
          images: [{ url: ogImage }],
        },
      };
    }
  } catch {
    // fallback
  }
  return {
    title: `${decodedCode} | Label Anvi`,
  };
}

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

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Product",
            name: product.name,
            sku: product.itemCode,
            description: product.description,
            category: product.category,
            brand: { "@type": "Brand", name: "Label Anvi" },
            offers: {
              "@type": "Offer",
              priceCurrency: "INR",
              price: (product.pricePaise / 100).toFixed(2),
              availability:
                product.stock > 0
                  ? "https://schema.org/InStock"
                  : "https://schema.org/OutOfStock",
              url: `https://labelanvi.com/products/${encodeURIComponent(product.itemCode)}`,
            },
          }),
        }}
      />
      <ProductDetailClient product={product} />
    </>
  );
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
