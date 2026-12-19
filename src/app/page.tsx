import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import { StorefrontClient } from "@/components/StorefrontClient";

async function StorefrontLoader() {
  await connection();
  await ensureSeeded();

  const products = await prisma.product.findMany({
    where: { isActive: true },
    orderBy: { itemCode: "asc" },
  });

  return <StorefrontClient initialProducts={products} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] text-sm text-[var(--text-secondary)]">
          Loading Anvi catalog...
        </div>
      }
    >
      <StorefrontLoader />
    </Suspense>
  );
}
