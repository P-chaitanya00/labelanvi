import { prisma } from "./prisma";

let ensured = false;

export async function ensureOrderColumns() {
  if (ensured) return;
  try {
    await prisma.$queryRawUnsafe(
      `SELECT "customerId", "trackingNote" FROM "Order" LIMIT 1`
    );
    ensured = true;
  } catch {
    try {
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "customerId" TEXT`
      );
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "trackingNote" TEXT NOT NULL DEFAULT ''`
      );
      ensured = true;
    } catch (e) {
      console.warn("ensureOrderColumns warning:", e);
    }
  }
}
