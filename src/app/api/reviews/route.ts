import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedCustomer } from "@/lib/customer-auth";
import { ensureReviewTable } from "@/lib/ensure-review-table";
import { ProductReviewSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const productId = req.nextUrl.searchParams.get("productId")?.trim() || "";
  if (!productId) {
    return NextResponse.json(
      { error: "productId is required" },
      { status: 400 }
    );
  }

  await ensureReviewTable();

  const reviews = await prisma.productReview.findMany({
    where: {
      productId,
      rating: { gte: 3.5 },
    },
    orderBy: [{ rating: "desc" }, { createdAt: "desc" }],
    take: 3,
    select: {
      id: true,
      reviewerName: true,
      rating: true,
      comment: true,
      createdAt: true,
    },
  });

  return NextResponse.json(
    { reviews },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: NextRequest) {
  try {
    await ensureReviewTable();
    const body = await req.json();
    const parsed = ProductReviewSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Please check your review details.",
        },
        { status: 400 }
      );
    }

    const { productId, reviewerName, rating, comment } = parsed.data;

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true },
    });

    if (!product) {
      return NextResponse.json(
        { error: "Product not found." },
        { status: 404 }
      );
    }

    const customer = await getAuthenticatedCustomer().catch(() => null);

    const created = await prisma.productReview.create({
      data: {
        productId,
        customerId: customer?.id ?? null,
        reviewerName,
        rating,
        comment,
      },
      select: {
        id: true,
        reviewerName: true,
        rating: true,
        comment: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        visible: created.rating >= 3.5,
        review: created,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/reviews error:", err);
    return NextResponse.json(
      { error: "Unable to submit review right now. Please try again." },
      { status: 500 }
    );
  }
}
