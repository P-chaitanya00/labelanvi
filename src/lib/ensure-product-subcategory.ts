import { prisma } from "./prisma";

let ensured = false;

export async function ensureProductSubCategoryColumn() {
  if (ensured) return;
  try {
    await prisma.$queryRawUnsafe(
      `SELECT "subCategory", "blouseType", "stitchingType", "pieceType", "pantAvailable", "pantPricePaise", "isClearance", "extraImagesJson", "shippingRatesJson" FROM "Product" LIMIT 1`
    );
    ensured = true;
  } catch {
    try {
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "subCategory" TEXT NOT NULL DEFAULT ''`
      );
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "blouseType" TEXT NOT NULL DEFAULT 'NA'`
      );
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "stitchingType" TEXT NOT NULL DEFAULT 'NA'`
      );
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "pieceType" TEXT NOT NULL DEFAULT 'NA'`
      );
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "pantAvailable" BOOLEAN NOT NULL DEFAULT false`
      );
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "pantPricePaise" INTEGER NOT NULL DEFAULT 0`
      );
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "isClearance" BOOLEAN NOT NULL DEFAULT false`
      );
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "extraImagesJson" TEXT NOT NULL DEFAULT '[]'`
      );
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "shippingRatesJson" TEXT NOT NULL DEFAULT ''`
      );
      ensured = true;
    } catch (e) {
      console.warn("ensureProductSubCategoryColumn warning:", e);
    }
  }
}
