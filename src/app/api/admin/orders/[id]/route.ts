import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/auth";
import { OrderStatusSchema } from "@/lib/validation";
import { ensureOrderColumns } from "@/lib/ensure-order-columns";
import { parseOrderItems } from "@/lib/order-items";
import { sendOrderStatusUpdateEmail } from "@/lib/email";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await ensureOrderColumns();
  const { id } = await context.params;
  const body = await req.json();
  const parsed = OrderStatusSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid order update" },
      { status: 400 }
    );
  }

  const existing = await prisma.order.findUnique({
    where: { id },
    select: {
      status: true,
      courierName: true,
      trackingNumber: true,
      trackingNote: true,
    },
  });

  if (!existing) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const updatedOrder = await prisma.order.update({
    where: { id },
    data: {
      status: parsed.data.status,
      ...(parsed.data.courierName !== undefined
        ? { courierName: parsed.data.courierName }
        : {}),
      ...(parsed.data.trackingNumber !== undefined
        ? { trackingNumber: parsed.data.trackingNumber }
        : {}),
      ...(parsed.data.trackingNote !== undefined
        ? { trackingNote: parsed.data.trackingNote }
        : {}),
    },
  });

  const items = parseOrderItems(updatedOrder.itemsJson);
  const statusChanged = existing.status !== updatedOrder.status;
  const trackingChanged =
    (parsed.data.courierName !== undefined &&
      existing.courierName !== updatedOrder.courierName) ||
    (parsed.data.trackingNumber !== undefined &&
      existing.trackingNumber !== updatedOrder.trackingNumber) ||
    (parsed.data.trackingNote !== undefined &&
      existing.trackingNote !== updatedOrder.trackingNote);

  if (
    (statusChanged && updatedOrder.status !== "PENDING") ||
    (trackingChanged && updatedOrder.status !== "PENDING")
  ) {
    await sendOrderStatusUpdateEmail({ ...updatedOrder, items }).catch((err) =>
      console.warn("Order status update email warning:", err)
    );
  }

  const rawOrder = await prisma.order.findUnique({
    where: { id },
    include: { emails: { orderBy: { createdAt: "asc" } } },
  });

  return NextResponse.json({
    order: rawOrder
      ? { ...rawOrder, items: parseOrderItems(rawOrder.itemsJson) }
      : { ...updatedOrder, items, emails: [] },
  });
}
