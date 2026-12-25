import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/auth";

const BulkImagesSchema = z.object({
  items: z
    .array(
      z.object({
        itemCode: z
          .string()
          .trim()
          .min(1)
          .max(40)
          .transform((v) => v.toUpperCase()),
        imageUrl: z.string().trim().min(1),
      })
    )
    .min(1)
    .max(200),
});

export async function POST(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = BulkImagesSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid image payload" },
        { status: 400 }
      );
    }

    const items = parsed.data.items;
    const codes = Array.from(new Set(items.map((i) => i.itemCode)));

    const existingProducts = await prisma.product.findMany({
      where: { itemCode: { in: codes } },
      select: { itemCode: true },
    });
    const existingSet = new Set(existingProducts.map((p) => p.itemCode));

    const matched = items.filter((i) => existingSet.has(i.itemCode));
    const unmatchedCodes = codes.filter((c) => !existingSet.has(c));

    let updatedCount = 0;
    const CHUNK_SIZE = 10;
    for (let start = 0; start < matched.length; start += CHUNK_SIZE) {
      const chunk = matched.slice(start, start + CHUNK_SIZE);
      await Promise.all(
        chunk.map(async (item) => {
          await prisma.product.update({
            where: { itemCode: item.itemCode },
            data: { imageUrl: item.imageUrl },
          });
          updatedCount++;
        })
      );
    }

    revalidatePath("/", "layout");
    return NextResponse.json({
      updatedCount,
      matchedCodes: matched.map((m) => m.itemCode),
      unmatchedCodes,
    });
  } catch (err) {
    console.error("Bulk images update error:", err);
    return NextResponse.json(
      { error: "Failed to save product images." },
      { status: 500 }
    );
  }
}
