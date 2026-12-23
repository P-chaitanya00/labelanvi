import { prisma } from "./prisma";

let ensured = false;

export async function ensureReviewTable() {
  if (ensured) return;
  try {
    await prisma.$queryRawUnsafe(`SELECT "id" FROM "ProductReview" LIMIT 1`);
    ensured = true;
  } catch {
    try {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "ProductReview" (
          "id" TEXT NOT NULL,
          "productId" TEXT NOT NULL,
          "customerId" TEXT,
          "reviewerName" TEXT NOT NULL,
          "rating" DOUBLE PRECISION NOT NULL,
          "comment" TEXT NOT NULL,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "ProductReview_pkey" PRIMARY KEY ("id"),
          CONSTRAINT "ProductReview_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE
        )
      `);
      await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS "ProductReview_productId_rating_createdAt_idx"
        ON "ProductReview"("productId", "rating", "createdAt")
      `);
      ensured = true;
    } catch (e) {
      console.warn("ensureReviewTable warning:", e);
    }
  }
}
