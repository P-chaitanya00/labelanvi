import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/auth";
import { ensureProductSubCategoryColumn } from "@/lib/ensure-product-subcategory";

const PatchSchema = z.object({
  isActive: z.boolean().optional(),
  showInCatalog: z.boolean().optional(),
  isClearance: z.boolean().optional(),
  stock: z.number().int().min(0).max(100000).optional(),
  priceRupees: z.number().positive().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await ensureProductSubCategoryColumn();
  const { id } = await context.params;
  const body = await req.json();
  const parsed = PatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update" }, { status: 400 });
  }

  const d = parsed.data;
  const product = await prisma.product.update({
    where: { id },
    data: {
      ...(typeof d.isActive === "boolean" ? { isActive: d.isActive } : {}),
      ...(typeof d.showInCatalog === "boolean"
        ? { showInCatalog: d.showInCatalog }
        : {}),
      ...(typeof d.isClearance === "boolean"
        ? { isClearance: d.isClearance }
        : {}),
      ...(typeof d.stock === "number" ? { stock: d.stock } : {}),
      ...(typeof d.priceRupees === "number"
        ? { pricePaise: Math.round(d.priceRupees * 100) }
        : {}),
    },
  });

  revalidatePath("/", "layout");
  revalidatePath("/clearance");
  return NextResponse.json({ product });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await ensureProductSubCategoryColumn();
  const { id } = await context.params;
  const orderRefs = await prisma.order.count({
    where: { itemsJson: { contains: id } },
  });

  if (orderRefs > 0) {
    // Archive instead of hard-delete to preserve order history
    const product = await prisma.product.update({
      where: { id },
      data: { isActive: false },
    });
    revalidatePath("/", "layout");
    return NextResponse.json({ archived: true, product });
  }

  await prisma.product.delete({ where: { id } });
  revalidatePath("/", "layout");
  return NextResponse.json({ deleted: true });
}
