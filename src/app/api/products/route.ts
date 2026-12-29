import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { INITIAL_PRODUCTS } from "@/lib/seed";
import { isAdminAuthenticated } from "@/lib/auth";
import { ProductUpsertSchema } from "@/lib/validation";
import { slugify } from "@/lib/format";
import { ensureProductSubCategoryColumn } from "@/lib/ensure-product-subcategory";
import { detectSubCategory } from "@/config/saree-subcategories";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code")?.trim().toUpperCase();
  const q = searchParams.get("q")?.trim();
  const category = searchParams.get("category")?.trim();

  try {
    await ensureProductSubCategoryColumn();
    const includeInactive =
      searchParams.get("all") === "true" && (await isAdminAuthenticated());

    if (code) {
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

    const rawProducts = await prisma.product.findMany({
      where: {
        ...(includeInactive ? {} : { isActive: true }),
        ...(!includeInactive && !q ? { showInCatalog: true } : {}),
        ...(category && category !== "All" ? { category } : {}),
      },
      orderBy: { itemCode: "asc" },
    });

    const products = q
      ? rawProducts.filter((p) => {
          const lq = q.toLowerCase();
          return (
            p.itemCode.toLowerCase().includes(lq) ||
            p.name.toLowerCase().includes(lq) ||
            p.category.toLowerCase().includes(lq) ||
            (p.subCategory || "").toLowerCase().includes(lq) ||
            p.description.toLowerCase().includes(lq)
          );
        })
      : rawProducts;

    return NextResponse.json(
      { products, exactMatch: false },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (err) {
    console.error("Database fallback on GET /api/products:", err);
    const fallback = INITIAL_PRODUCTS.map((p) => ({ ...p, id: p.itemCode }));
    if (code) {
      const exact = fallback.find((p) => p.itemCode === code);
      if (exact) {
        return NextResponse.json({ products: [exact], exactMatch: true });
      }
      return NextResponse.json({
        products: fallback.filter((p) => p.itemCode.includes(code)),
        exactMatch: false,
      });
    }
    const filtered = fallback.filter((p) => {
      if (category && category !== "All" && p.category !== category) return false;
      if (q) {
        const lq = q.toLowerCase();
        return (
          p.itemCode.toLowerCase().includes(lq) ||
          p.name.toLowerCase().includes(lq) ||
          p.category.toLowerCase().includes(lq)
        );
      }
      return true;
    });
    return NextResponse.json({ products: filtered, exactMatch: false });
  }
}

export async function POST(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!process.env.DATABASE_URL) {
    return NextResponse.json(
      {
        error:
          "Database not connected. Add Neon DATABASE_URL in Cloudflare Variables & Secrets.",
      },
      { status: 503 }
    );
  }

  try {
    await ensureProductSubCategoryColumn();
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
    const resolvedSubCategory = detectSubCategory(
      d.category,
      d.name,
      d.description,
      d.subCategory
    );
    const resolvedBlouseType =
      d.category.toLowerCase() === "sarees" ? d.blouseType || "NA" : "NA";
    const resolvedStitchingType =
      d.category.toLowerCase() === "sarees" ? d.stitchingType || "NA" : "NA";
    const isDressMaterial = d.category.toLowerCase() === "dress materials";
    const resolvedPieceType = isDressMaterial ? d.pieceType || "NA" : "NA";
    const resolvedPantPricePaise =
      isDressMaterial && d.pantAvailable && d.pantPriceRupees > 0
        ? Math.round(d.pantPriceRupees * 100)
        : 0;
    const resolvedPantAvailable = resolvedPantPricePaise > 0;

    const resolvedImageUrl = d.imageUrl.trim() || "/products/placeholder.svg";
    const cleanedExtraImages = (d.extraImages || [])
      .map((u) => u.trim())
      .filter((u) => u.length > 0 && u !== resolvedImageUrl)
      .slice(0, 3);
    const extraImagesJson = JSON.stringify(cleanedExtraImages);

    const product = await prisma.product.upsert({
      where: { itemCode: d.itemCode },
      update: {
        name: d.name,
        description: d.description,
        category: d.category,
        subCategory: resolvedSubCategory,
        blouseType: resolvedBlouseType,
        stitchingType: resolvedStitchingType,
        pieceType: resolvedPieceType,
        pantAvailable: resolvedPantAvailable,
        pantPricePaise: resolvedPantPricePaise,
        mrpPaise,
        pricePaise,
        gstRate: d.gstRate,
        stock: d.stock,
        imageUrl: resolvedImageUrl,
        extraImagesJson,
        shippingRatesJson: d.shippingRatesJson || "",
        isActive: d.isActive,
        showInCatalog: d.showInCatalog,
        isClearance: d.isClearance,
      },
      create: {
        itemCode: d.itemCode,
        name: d.name,
        slug,
        description: d.description,
        category: d.category,
        subCategory: resolvedSubCategory,
        blouseType: resolvedBlouseType,
        stitchingType: resolvedStitchingType,
        pieceType: resolvedPieceType,
        pantAvailable: resolvedPantAvailable,
        pantPricePaise: resolvedPantPricePaise,
        mrpPaise,
        pricePaise,
        gstRate: d.gstRate,
        stock: d.stock,
        imageUrl: resolvedImageUrl,
        extraImagesJson,
        shippingRatesJson: d.shippingRatesJson || "",
        isActive: d.isActive,
        showInCatalog: d.showInCatalog,
        isClearance: d.isClearance,
      },
    });

    revalidatePath("/", "layout");
    revalidatePath("/clearance");
    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    console.error("Product upsert error:", err);
    return NextResponse.json(
      { error: "Failed to save product" },
      { status: 500 }
    );
  }
}
