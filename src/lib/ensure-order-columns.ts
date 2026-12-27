import { prisma } from "./prisma";

let ensured = false;

export async function ensureOrderColumns() {
  if (ensured) return;
  try {
    await prisma.$queryRawUnsafe(
      `SELECT "customerId", "courierName", "trackingNumber", "trackingNote", "itemsJson", "discountPaise", "couponCode" FROM "Order" LIMIT 1`
    );
    ensured = true;
  } catch {
    try {
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "customerId" TEXT`
      );
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "courierName" TEXT NOT NULL DEFAULT ''`
      );
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "trackingNumber" TEXT NOT NULL DEFAULT ''`
      );
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "trackingNote" TEXT NOT NULL DEFAULT ''`
      );
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "itemsJson" TEXT NOT NULL DEFAULT '[]'`
      );
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "discountPaise" INTEGER NOT NULL DEFAULT 0`
      );
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "couponCode" TEXT NOT NULL DEFAULT ''`
      );

      // Migrate any legacy OrderItem rows into Order.itemsJson before dropping OrderItem
      try {
        await prisma.$executeRawUnsafe(`
          UPDATE "Order" o
          SET "itemsJson" = COALESCE((
            SELECT json_agg(json_build_object(
              'id', oi."id",
              'productId', oi."productId",
              'itemCode', oi."itemCode",
              'productName', oi."productName",
              'unitPricePaise', oi."unitPricePaise",
              'gstRate', oi."gstRate",
              'quantity', oi."quantity",
              'lineTotalPaise', oi."lineTotalPaise"
            ))::text
            FROM "OrderItem" oi
            WHERE oi."orderId" = o."id"
          ), '[]')
          WHERE o."itemsJson" = '[]'
        `);
      } catch {
        // OrderItem table may already be absent
      }

      await prisma.$executeRawUnsafe(`DROP TABLE IF EXISTS "OrderItem"`);
      await prisma.$executeRawUnsafe(`DROP TABLE IF EXISTS "OtpVerification"`);
      ensured = true;
    } catch (e) {
      console.warn("ensureOrderColumns warning:", e);
    }
  }
}
