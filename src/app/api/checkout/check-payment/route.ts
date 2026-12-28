import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import { prisma } from "@/lib/prisma";
import { ensureOrderColumns } from "@/lib/ensure-order-columns";
import { parseOrderItems } from "@/lib/order-items";
import { confirmPaidOrder } from "@/lib/order-confirm";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    await ensureOrderColumns();
    const body = (await req.json()) as { orderId?: string };
    const orderId = (body?.orderId || "").trim();
    if (!orderId) {
      return NextResponse.json({ error: "orderId is required" }, { status: 400 });
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (order.status !== "PENDING") {
      return NextResponse.json({
        confirmed: true,
        order: { ...order, items: parseOrderItems(order.itemsJson) },
      });
    }

    // Directly query Razorpay API if still PENDING (handles mobile UPI redirects & delayed webhooks)
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (keyId && keySecret && order.razorpayOrderId) {
      try {
        const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
        const payments = await razorpay.orders.fetchPayments(
          order.razorpayOrderId
        );
        const captured = payments.items?.find(
          (p) => p.status === "captured" || p.status === "authorized"
        );
        if (captured?.id) {
          const result = await confirmPaidOrder({
            orderId: order.id,
            razorpayPaymentId: captured.id,
            paymentMethod: "RAZORPAY",
          });
          return NextResponse.json({
            confirmed: true,
            order: result.order,
          });
        }
      } catch (rpErr) {
        console.warn("Razorpay fetchPayments check warning:", rpErr);
      }
    }

    return NextResponse.json({ confirmed: false, status: order.status });
  } catch (err) {
    console.error("Check payment status error:", err);
    return NextResponse.json(
      { error: "Unable to check payment status" },
      { status: 500 }
    );
  }
}
