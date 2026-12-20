import { prisma } from "./prisma";

let ensured = false;

export async function ensureCustomizationTable() {
  if (ensured) return;
  try {
    await prisma.$queryRawUnsafe(`SELECT 1 FROM "CustomizationRequest" LIMIT 1`);
    ensured = true;
  } catch {
    try {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "CustomizationRequest" (
          "id" TEXT NOT NULL PRIMARY KEY,
          "customerName" TEXT NOT NULL,
          "phone" TEXT NOT NULL,
          "email" TEXT NOT NULL DEFAULT '',
          "itemCode" TEXT NOT NULL DEFAULT '',
          "productName" TEXT NOT NULL DEFAULT '',
          "requirements" TEXT NOT NULL,
          "status" TEXT NOT NULL DEFAULT 'NEW',
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
      ensured = true;
    } catch (e) {
      console.warn("ensureCustomizationTable warning:", e);
    }
  }
}
