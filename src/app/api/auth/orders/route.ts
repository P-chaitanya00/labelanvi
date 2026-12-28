import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedCustomer } from "@/lib/customer-auth";
import { ensureOrderColumns } from "@/lib/ensure-order-columns";
import { parseOrderItems } from "@/lib/order-items";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getAuthenticatedCustomer();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await ensureOrderColumns();
  const normalizedPhone = user.phone.replace(/\D/g, "").slice(-10);
  const rawOrders = await prisma.order.findMany({
    where: {
      OR: [
        { customerId: user.id },
        { customerPhone: user.phone },
        ...(normalizedPhone ? [{ customerPhone: normalizedPhone }] : []),
        { customerEmail: user.email.toLowerCase() },
      ],
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      orderNumber: true,
      status: true,
      courierName: true,
      trackingNumber: true,
      trackingNote: true,
      paymentMethod: true,
      shippingAddress: true,
      city: true,
      state: true,
      pincode: true,
      totalPaise: true,
      createdAt: true,
      itemsJson: true,
    },
    take: 50,
  });

  const orders = rawOrders.map((o) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    status: o.status,
    courierName: o.courierName,
    trackingNumber: o.trackingNumber,
    trackingNote: o.trackingNote,
    paymentMethod: o.paymentMethod,
    shippingAddress: o.shippingAddress,
    city: o.city,
    state: o.state,
    pincode: o.pincode,
    totalPaise: o.totalPaise,
    createdAt: o.createdAt,
    items: parseOrderItems(o.itemsJson),
  }));

  return NextResponse.json(
    { orders },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    }
  );
}
