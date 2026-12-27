import { prisma } from "./prisma";

let ensured = false;

export async function ensureCouponTable() {
  if (ensured) return;
  try {
    await prisma.$queryRawUnsafe(`SELECT "id" FROM "Coupon" LIMIT 1`);
    ensured = true;
  } catch {
    try {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "Coupon" (
          "id" TEXT NOT NULL PRIMARY KEY,
          "code" TEXT NOT NULL UNIQUE,
          "title" TEXT NOT NULL,
          "ruleType" TEXT NOT NULL DEFAULT 'ALL',
          "minItems" INTEGER NOT NULL DEFAULT 1,
          "minOrderPaise" INTEGER NOT NULL DEFAULT 0,
          "discountType" TEXT NOT NULL DEFAULT 'PERCENT',
          "discountValue" INTEGER NOT NULL,
          "maxDiscountPaise" INTEGER NOT NULL DEFAULT 0,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "expiresAt" TIMESTAMP(3),
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS "Coupon_isActive_code_idx"
        ON "Coupon"("isActive", "code")
      `);
      ensured = true;
    } catch (e) {
      console.warn("ensureCouponTable warning:", e);
    }
  }
}
