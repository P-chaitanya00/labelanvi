import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import { ProductDetailClient } from "@/components/ProductDetailClient";

async function ProductDetailLoader({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  await connection();
  await ensureSeeded();
  const { code } = await params;
  const decodedCode = decodeURIComponent(code).trim().toUpperCase();

  const product = await prisma.product.findFirst({
    where: {
      OR: [{ itemCode: decodedCode }, { slug: code.toLowerCase() }],
      isActive: true,
    },
  });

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
          Loading product...
        </div>
      }
    >
      <ProductDetailLoader params={params} />
    </Suspense>
  );
}
