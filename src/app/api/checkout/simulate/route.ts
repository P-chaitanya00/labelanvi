import { NextResponse } from "next/server";
import { z } from "zod";
import { confirmPaidOrder } from "@/lib/order-confirm";

const SimulateSchema = z.object({
  orderId: z.string().min(1),
});

export async function POST(req: Request) {
  // Only allow simulated test payments when live Razorpay keys are not configured
  if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
    return NextResponse.json(
      { error: "Simulated checkout is disabled in live Razorpay mode." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const parsed = SimulateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid orderId" }, { status: 400 });
    }

    const simulatedPaymentId = `pay_sim_${Date.now()}_${Math.floor(
      1000 + Math.random() * 9000
    )}`;

    const result = await confirmPaidOrder({
      orderId: parsed.data.orderId,
      razorpayPaymentId: simulatedPaymentId,
      paymentMethod: "SIMULATED_TEST",
    });

    return NextResponse.json({
      order: result.order,
      alreadyConfirmed: result.alreadyConfirmed,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Payment confirmation failed";
    return NextResponse.json({ error: message }, { status: 409 });
  }
}
