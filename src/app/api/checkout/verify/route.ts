import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { confirmPaidOrder } from "@/lib/order-confirm";

const VerifySchema = z.object({
  orderId: z.string().min(1),
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

export async function POST(req: Request) {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "Razorpay secret not configured." },
      { status: 500 }
    );
  }

  try {
    const body = await req.json();
    const parsed = VerifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid payment verification payload." },
        { status: 400 }
      );
    }

    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      parsed.data;

    const expectedSig = crypto
      .createHmac("sha256", secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const sigBuf = Buffer.from(razorpay_signature, "utf8");
    const expectedBuf = Buffer.from(expectedSig, "utf8");

    if (
      sigBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(sigBuf, expectedBuf)
    ) {
      return NextResponse.json(
        { error: "Payment signature verification failed." },
        { status: 401 }
      );
    }

    const result = await confirmPaidOrder({
      orderId,
      razorpayPaymentId: razorpay_payment_id,
      paymentMethod: "RAZORPAY",
    });

    return NextResponse.json({
      order: result.order,
      alreadyConfirmed: result.alreadyConfirmed,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Payment verification failed";
    return NextResponse.json({ error: message }, { status: 409 });
  }
}
