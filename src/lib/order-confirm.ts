import { prisma } from "./prisma";
import { sendOrderConfirmationEmails } from "./email";
import { parseOrderItems } from "./order-items";
import { ensureOrderColumns } from "./ensure-order-columns";

export async function confirmPaidOrder(params: {
  orderId: string;
  razorpayPaymentId: string;
  paymentMethod: "RAZORPAY" | "SIMULATED_TEST";
}) {
  await ensureOrderColumns();

  // Idempotency check: if already paid with this paymentId, return without duplicating emails or stock decrement
  const existingPaid = await prisma.order.findFirst({
    where: {
      OR: [
        { razorpayPaymentId: params.razorpayPaymentId },
        { id: params.orderId, status: { not: "PENDING" } },
      ],
    },
  });

  if (existingPaid) {
    return {
      order: { ...existingPaid, items: parseOrderItems(existingPaid.itemsJson) },
      alreadyConfirmed: true,
    };
  }

  const txResult = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: params.orderId },
    });

    if (!order) {
      throw new Error("Order not found");
    }

    const items = parseOrderItems(order.itemsJson);

    if (order.status !== "PENDING") {
      return { order: { ...order, items }, alreadyConfirmed: true };
    }

    // Atomic stock decrement for every item in the order
    for (const item of items) {
      const updated = await tx.product.updateMany({
        where: {
          id: item.productId,
          stock: { gte: item.quantity },
        },
        data: {
          stock: { decrement: item.quantity },
        },
      });

      if (updated.count === 0) {
        throw new Error(
          `Insufficient stock for ${item.productName} (${item.itemCode})`
        );
      }
    }

    const updatedOrder = await tx.order.update({
      where: { id: order.id },
      data: {
        status: "PAID",
        paymentMethod: params.paymentMethod,
        razorpayPaymentId: params.razorpayPaymentId,
      },
    });

    return { order: { ...updatedOrder, items }, alreadyConfirmed: false };
  });

  if (!txResult.alreadyConfirmed) {
    await sendOrderConfirmationEmails(txResult.order);
  }
  return txResult;
}
