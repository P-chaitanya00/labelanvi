import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/auth";
import { ensureOrderColumns } from "@/lib/ensure-order-columns";
import { parseOrderItems } from "@/lib/order-items";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await ensureOrderColumns();
  const rawOrders = await prisma.order.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      emails: {
        orderBy: { createdAt: "asc" },
      },
    },
    take: 100,
  });

  const orders = rawOrders.map((o) => ({
    ...o,
    items: parseOrderItems(o.itemsJson),
  }));

  return NextResponse.json({ orders });
}
