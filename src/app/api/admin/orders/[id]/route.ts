import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/auth";
import { OrderStatusSchema } from "@/lib/validation";
import { ensureOrderColumns } from "@/lib/ensure-order-columns";
import { parseOrderItems } from "@/lib/order-items";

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

  const rawOrder = await prisma.order.update({
    where: { id },
    data: {
      status: parsed.data.status,
      ...(parsed.data.trackingNote !== undefined
        ? { trackingNote: parsed.data.trackingNote }
        : {}),
    },
    include: { emails: true },
  });

  return NextResponse.json({
    order: { ...rawOrder, items: parseOrderItems(rawOrder.itemsJson) },
  });
}
