import { prisma } from "./prisma";

let ensured = false;

export async function ensureProductSubCategoryColumn() {
  if (ensured) return;
  try {
    await prisma.$queryRawUnsafe(
      `SELECT "subCategory", "blouseType", "stitchingType" FROM "Product" LIMIT 1`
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
      ensured = true;
    } catch (e) {
      console.warn("ensureProductSubCategoryColumn warning:", e);
    }
  }
}
