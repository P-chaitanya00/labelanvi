import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/auth";
import { ensureCouponTable } from "@/lib/ensure-coupon-table";

export const dynamic = "force-dynamic";

const CreateCouponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2, "Coupon code must be at least 2 characters")
      .max(30, "Coupon code must be 30 characters or fewer")
      .regex(/^[A-Za-z0-9_-]+$/, "Use letters, numbers, - or _ only")
      .transform((v) => v.toUpperCase()),
    title: z.string().trim().min(2, "Title is required").max(120),
    ruleType: z
      .enum(["FIRST_ORDER", "SECOND_ORDER", "MIN_ITEMS", "ALL"])
      .default("ALL"),
    minItems: z.number().int().min(1).max(50).default(1),
    minOrderRupees: z.number().min(0).max(500000).default(0),
    discountType: z.enum(["PERCENT", "FLAT"]).default("PERCENT"),
    discountValue: z.number().positive("Discount value must be greater than 0"),
    maxDiscountRupees: z.number().min(0).max(500000).default(0),
    expiresAt: z.string().trim().optional().default(""),
  })
  .refine(
    (d) => d.discountType !== "PERCENT" || (d.discountValue >= 1 && d.discountValue <= 90),
    {
      message: "Percentage discount must be between 1% and 90%",
      path: ["discountValue"],
    }
  );

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await ensureCouponTable();
  const coupons = await prisma.coupon.findMany({
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(
    { coupons },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    await ensureCouponTable();
    const body = await req.json();
    const parsed = CreateCouponSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid coupon details" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const storedDiscountValue =
      d.discountType === "PERCENT"
        ? Math.round(d.discountValue)
        : Math.round(d.discountValue * 100);

    const minItems =
      d.ruleType === "MIN_ITEMS" ? Math.max(2, d.minItems) : d.minItems;

    const expiresDate =
      d.expiresAt && !Number.isNaN(Date.parse(d.expiresAt))
        ? new Date(
            d.expiresAt.includes("T")
              ? d.expiresAt
              : `${d.expiresAt}T23:59:59.999+05:30`
          )
        : null;

    const coupon = await prisma.coupon.upsert({
      where: { code: d.code },
      update: {
        title: d.title,
        ruleType: d.ruleType,
        minItems,
        minOrderPaise: Math.round(d.minOrderRupees * 100),
        discountType: d.discountType,
        discountValue: storedDiscountValue,
        maxDiscountPaise: Math.round(d.maxDiscountRupees * 100),
        expiresAt: expiresDate,
        isActive: true,
      },
      create: {
        code: d.code,
        title: d.title,
        ruleType: d.ruleType,
        minItems,
        minOrderPaise: Math.round(d.minOrderRupees * 100),
        discountType: d.discountType,
        discountValue: storedDiscountValue,
        maxDiscountPaise: Math.round(d.maxDiscountRupees * 100),
        expiresAt: expiresDate,
        isActive: true,
      },
    });

    return NextResponse.json({ coupon }, { status: 201 });
  } catch (err) {
    console.error("Create coupon error:", err);
    return NextResponse.json(
      { error: "Failed to save coupon." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    await ensureCouponTable();
    const body = await req.json();
    const id = typeof body?.id === "string" ? body.id : "";
    const isActive = Boolean(body?.isActive);
    if (!id) {
      return NextResponse.json({ error: "Coupon id is required" }, { status: 400 });
    }
    const coupon = await prisma.coupon.update({
      where: { id },
      data: { isActive },
    });
    return NextResponse.json({ coupon });
  } catch (err) {
    console.error("Update coupon error:", err);
    return NextResponse.json(
      { error: "Failed to update coupon." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    await ensureCouponTable();
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Coupon id is required" }, { status: 400 });
    }
    await prisma.coupon.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete coupon error:", err);
    return NextResponse.json(
      { error: "Failed to delete coupon." },
      { status: 500 }
    );
  }
}
