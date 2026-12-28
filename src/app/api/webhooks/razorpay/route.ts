import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { confirmPaidOrder } from "@/lib/order-confirm";
import { ensureOrderColumns } from "@/lib/ensure-order-columns";

export async function POST(req: Request) {
  try {
    await ensureOrderColumns();
    const rawBody = await req.text();
    const signature = req.headers.get("x-razorpay-signature");
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (!secret || !signature) {
      return NextResponse.json({ error: "Missing signature" }, { status: 400 });
    }

    const expectedSig = crypto
      .createHmac("sha256", secret)
      .update(rawBody)
      .digest("hex");

    const sigBuf = Buffer.from(signature, "utf8");
    const expectedBuf = Buffer.from(expectedSig, "utf8");

    if (
      sigBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(sigBuf, expectedBuf)
    ) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    const payload = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            notes?: { internal_order_id?: string };
          };
        };
      };
    };

    if (payload.event === "order.paid" || payload.event === "payment.captured") {
      const entity = payload.payload?.payment?.entity;
      const paymentId = entity?.id;
      const rpOrderId = entity?.order_id;
      const internalOrderId = entity?.notes?.internal_order_id;

      if (!paymentId) {
        return NextResponse.json({ ok: true });
      }

      const order = await prisma.order.findFirst({
        where: {
          OR: [
            ...(internalOrderId ? [{ id: internalOrderId }] : []),
            ...(rpOrderId ? [{ razorpayOrderId: rpOrderId }] : []),
          ],
        },
      });

      if (order) {
        await confirmPaidOrder({
          orderId: order.id,
          razorpayPaymentId: paymentId,
          paymentMethod: "RAZORPAY",
        });
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Webhook error:", err);
    return NextResponse.json({ error: "Webhook failed" }, { status: 500 });
  }
}
