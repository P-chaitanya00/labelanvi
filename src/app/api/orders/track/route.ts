import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureOrderColumns } from "@/lib/ensure-order-columns";
import { parseOrderItems } from "@/lib/order-items";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const orderNumber = searchParams.get("orderNumber")?.trim().toUpperCase();
  const contact = searchParams.get("contact")?.trim().toLowerCase();

  if (!orderNumber || !contact) {
    return NextResponse.json(
      { error: "Enter both Order ID and your email or 10-digit mobile." },
      { status: 400 }
    );
  }

  await ensureOrderColumns();

  const order = await prisma.order.findFirst({
    where: {
      orderNumber,
      OR: [
        { customerEmail: contact },
        { customerPhone: contact },
      ],
    },
  });

  if (!order) {
    return NextResponse.json(
      { error: "No matching order found. Please check your Order ID and contact." },
      { status: 404 }
    );
  }

  return NextResponse.json(
    {
      order: {
        orderNumber: order.orderNumber,
        status: order.status,
        courierName: order.courierName,
        trackingNumber: order.trackingNumber,
        trackingNote: order.trackingNote,
        city: order.city,
        state: order.state,
        pincode: order.pincode,
        totalPaise: order.totalPaise,
        createdAt: order.createdAt,
        items: parseOrderItems(order.itemsJson),
      },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
