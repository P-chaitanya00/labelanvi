import { prisma } from "./prisma";

let ensured = false;

export async function ensureOfferTable() {
  if (ensured) return;
  try {
    await prisma.$queryRawUnsafe(`SELECT 1 FROM "Offer" LIMIT 1`);
    ensured = true;
  } catch {
    try {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "Offer" (
          "id" TEXT NOT NULL PRIMARY KEY,
          "title" TEXT NOT NULL,
          "description" TEXT NOT NULL DEFAULT '',
          "bannerUrl" TEXT NOT NULL,
          "delaySecs" INTEGER NOT NULL DEFAULT 15,
          "expiresAt" TIMESTAMP(3) NOT NULL,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
      ensured = true;
    } catch (e) {
      console.warn("ensureOfferTable warning:", e);
    }
  }
}
