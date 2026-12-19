import { prisma } from "./prisma";
import { sendOrderConfirmationEmails } from "./email";

export async function confirmPaidOrder(params: {
  orderId: string;
  razorpayPaymentId: string;
  paymentMethod: "RAZORPAY" | "SIMULATED_TEST";
}) {
  // Idempotency check: if already paid with this paymentId, return without duplicating emails or stock decrement
  const existingPaid = await prisma.order.findFirst({
    where: {
      OR: [
        { razorpayPaymentId: params.razorpayPaymentId },
        { id: params.orderId, status: { not: "PENDING" } },
      ],
    },
    include: { items: true },
  });

  if (existingPaid) {
    return { order: existingPaid, alreadyConfirmed: true };
  }

  const confirmedOrder = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: params.orderId },
      include: { items: true },
    });

    if (!order) {
      throw new Error("Order not found");
    }

    if (order.status !== "PENDING") {
      return order;
    }

    // Atomic stock decrement for every item in the order
    for (const item of order.items) {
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

    return tx.order.update({
      where: { id: order.id },
      data: {
        status: "PAID",
        paymentMethod: params.paymentMethod,
        razorpayPaymentId: params.razorpayPaymentId,
      },
      include: { items: true },
    });
  });

  await sendOrderConfirmationEmails(confirmedOrder);
  return { order: confirmedOrder, alreadyConfirmed: false };
}
