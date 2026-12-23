import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedCustomer } from "@/lib/customer-auth";
import { ensureOrderColumns } from "@/lib/ensure-order-columns";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getAuthenticatedCustomer();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await ensureOrderColumns();
  const orders = await prisma.order.findMany({
    where: {
      OR: [{ customerId: user.id }, { customerPhone: user.phone }],
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      orderNumber: true,
      status: true,
      trackingNote: true,
      paymentMethod: true,
      shippingAddress: true,
      city: true,
      state: true,
      pincode: true,
      totalPaise: true,
      createdAt: true,
      items: {
        select: {
          id: true,
          itemCode: true,
          productName: true,
          quantity: true,
          lineTotalPaise: true,
        },
      },
    },
    take: 50,
  });

  return NextResponse.json(
    { orders },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    }
  );
}
