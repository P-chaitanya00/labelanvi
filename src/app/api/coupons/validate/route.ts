import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedCustomer } from "@/lib/customer-auth";
import { ensureCouponTable } from "@/lib/ensure-coupon-table";
import {
  evaluateCoupon,
  getCustomerCompletedOrderCount,
} from "@/lib/coupons";
import { getStoreConfig } from "@/lib/store-config";

export const dynamic = "force-dynamic";

const ValidateSchema = z.object({
  code: z.string().trim().min(1, "Enter a coupon code"),
  subtotalPaise: z.number().int().min(0),
  totalQty: z.number().int().min(1),
});

export async function GET() {
  try {
    await ensureCouponTable();
    const now = new Date();
    const coupons = await prisma.coupon.findMany({
      where: {
        isActive: true,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      orderBy: { createdAt: "desc" },
    });

    const customer = await getAuthenticatedCustomer().catch(() => null);
    const completedOrders = customer
      ? await getCustomerCompletedOrderCount({
          customerId: customer.id,
          customerPhone: customer.phone,
          customerEmail: customer.email,
        })
      : null;

    return NextResponse.json(
      { coupons, completedOrders },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("List available coupons error:", err);
    return NextResponse.json({ coupons: [], completedOrders: null });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = ValidateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid coupon input" },
        { status: 400 }
      );
    }

    const customer = await getAuthenticatedCustomer().catch(() => null);
    const result = await evaluateCoupon({
      code: parsed.data.code,
      customerId: customer?.id ?? null,
      customerPhone: customer?.phone ?? null,
      customerEmail: customer?.email ?? null,
      subtotalPaise: parsed.data.subtotalPaise,
      totalQty: parsed.data.totalQty,
    });

    if (!result.valid) {
      return NextResponse.json(
        { error: result.reason || "Coupon is not applicable." },
        { status: 400 }
      );
    }

    const config = await getStoreConfig();
    const discountedSubtotalPaise = Math.max(
      0,
      parsed.data.subtotalPaise - result.discountPaise
    );
    const shippingPaise =
      discountedSubtotalPaise >= config.freeShippingPaise
        ? 0
        : config.standardShippingPaise;
    const totalPaise = discountedSubtotalPaise + shippingPaise;

    return NextResponse.json({
      ...result,
      discountedSubtotalPaise,
      shippingPaise,
      totalPaise,
    });
  } catch (err) {
    console.error("Validate coupon error:", err);
    return NextResponse.json(
      { error: "Unable to validate coupon." },
      { status: 500 }
    );
  }
}
