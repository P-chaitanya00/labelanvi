import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import { isAdminAuthenticated } from "@/lib/auth";
import { ProductUpsertSchema } from "@/lib/validation";
import { slugify } from "@/lib/format";

export async function GET(req: Request) {
  await ensureSeeded();

  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code")?.trim().toUpperCase();
  const q = searchParams.get("q")?.trim();
  const category = searchParams.get("category")?.trim();
  const includeInactive = searchParams.get("all") === "true" && (await isAdminAuthenticated());

  if (code) {
    // Exact or prefix unique product code lookup
    const exact = await prisma.product.findFirst({
      where: {
        itemCode: code,
        ...(includeInactive ? {} : { isActive: true }),
      },
    });
    if (exact) {
      return NextResponse.json({ products: [exact], exactMatch: true });
    }
    const partial = await prisma.product.findMany({
      where: {
        itemCode: { contains: code },
        ...(includeInactive ? {} : { isActive: true }),
      },
      orderBy: { itemCode: "asc" },
      take: 24,
    });
    return NextResponse.json({ products: partial, exactMatch: false });
  }

  const products = await prisma.product.findMany({
    where: {
      ...(includeInactive ? {} : { isActive: true }),
      ...(category && category !== "All" ? { category } : {}),
      ...(q
        ? {
            OR: [
              { itemCode: { contains: q.toUpperCase() } },
              { name: { contains: q } },
              { category: { contains: q } },
              { description: { contains: q } },
            ],
          }
        : {}),
    },
    orderBy: { itemCode: "asc" },
  });

  return NextResponse.json({ products, exactMatch: false });
}

export async function POST(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = ProductUpsertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid product data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const mrpPaise = Math.round(d.mrpRupees * 100);
    const pricePaise = Math.round(d.priceRupees * 100);
    const slug = `${slugify(d.name)}-${slugify(d.itemCode)}`;

    const product = await prisma.product.upsert({
      where: { itemCode: d.itemCode },
      update: {
        name: d.name,
        description: d.description,
        category: d.category,
        mrpPaise,
        pricePaise,
        gstRate: d.gstRate,
        stock: d.stock,
        imageUrl: d.imageUrl,
        isActive: d.isActive,
      },
      create: {
        itemCode: d.itemCode,
        name: d.name,
        slug,
        description: d.description,
        category: d.category,
        mrpPaise,
        pricePaise,
        gstRate: d.gstRate,
        stock: d.stock,
        imageUrl: d.imageUrl,
        isActive: d.isActive,
      },
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    console.error("Product upsert error:", err);
    return NextResponse.json(
      { error: "Failed to save product" },
      { status: 500 }
    );
  }
}
