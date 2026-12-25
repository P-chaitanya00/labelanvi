import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/auth";
import { slugify } from "@/lib/format";
import { ensureProductSubCategoryColumn } from "@/lib/ensure-product-subcategory";
import { detectSubCategory } from "@/config/saree-subcategories";

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function findColumnIndex(headers: string[], candidates: string[]): number {
  const normalized = headers.map((h) =>
    h.toLowerCase().replace(/[^a-z0-9]/g, "")
  );
  for (const cand of candidates) {
    const key = cand.toLowerCase().replace(/[^a-z0-9]/g, "");
    const idx = normalized.indexOf(key);
    if (idx !== -1) return idx;
  }
  return -1;
}

interface ParsedRow {
  itemCode: string;
  name: string;
  pricePaise: number;
  mrpPaise: number;
  stock: number;
  gstRate: number;
  category: string;
  subCategory: string;
  description: string;
  csvImageUrl: string;
}

export async function POST(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await ensureProductSubCategoryColumn();
    const { csvText } = (await req.json()) as { csvText?: string };
    if (!csvText || typeof csvText !== "string") {
      return NextResponse.json(
        { error: "CSV content is required" },
        { status: 400 }
      );
    }

    const lines = csvText
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .split("\n")
      .filter((l) => l.trim().length > 0);

    if (lines.length < 2) {
      return NextResponse.json(
        {
          error:
            "CSV must include a header row and at least one product row.",
        },
        { status: 400 }
      );
    }

    const headers = parseCsvLine(lines[0]);
    const codeIdx = findColumnIndex(headers, [
      "itemCode",
      "item_code",
      "sku",
      "productCode",
      "code",
      "barcode",
    ]);
    const nameIdx = findColumnIndex(headers, [
      "itemName",
      "name",
      "productName",
      "title",
    ]);
    const priceIdx = findColumnIndex(headers, [
      "salePrice",
      "salesPrice",
      "price",
      "sellingPrice",
    ]);
    const mrpIdx = findColumnIndex(headers, ["mrp", "listPrice"]);
    const stockIdx = findColumnIndex(headers, [
      "stock",
      "currentStock",
      "qty",
      "quantity",
    ]);
    const gstIdx = findColumnIndex(headers, [
      "gst",
      "gstRate",
      "tax",
      "taxRate",
    ]);
    const catIdx = findColumnIndex(headers, ["category", "group"]);
    const subCatIdx = findColumnIndex(headers, [
      "subCategory",
      "sub_category",
      "subSection",
      "sub_section",
      "weave",
      "type",
    ]);
    const descIdx = findColumnIndex(headers, ["description", "details"]);
    const imgIdx = findColumnIndex(headers, [
      "imageUrl",
      "image_url",
      "image",
      "photo",
      "photoUrl",
      "img",
      "picture",
    ]);

    if (codeIdx === -1 || nameIdx === -1 || priceIdx === -1) {
      return NextResponse.json(
        {
          error:
            "Excel/CSV must contain Item Code, Item Name, and Sale Price columns.",
        },
        { status: 400 }
      );
    }

    const parsedRows: ParsedRow[] = [];
    const errors: string[] = [];

    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      const itemCode = (cols[codeIdx] || "").trim().toUpperCase();
      const name = (cols[nameIdx] || "").trim();
      const rawPrice = parseFloat(
        (cols[priceIdx] || "0").replace(/[₹,\s]/g, "")
      );
      const rawMrp =
        mrpIdx !== -1
          ? parseFloat((cols[mrpIdx] || "").replace(/[₹,\s]/g, ""))
          : rawPrice;
      const stock =
        stockIdx !== -1
          ? Math.max(
              0,
              parseInt((cols[stockIdx] || "0").replace(/[^\d]/g, ""), 10) || 0
            )
          : 10;
      const gstRate =
        gstIdx !== -1
          ? Math.min(
              28,
              Math.max(
                0,
                parseInt((cols[gstIdx] || "18").replace(/[^\d]/g, ""), 10) || 18
              )
            )
          : 18;
      const category =
        catIdx !== -1 && cols[catIdx] ? cols[catIdx].trim() : "Sarees";
      const rawSubCat =
        subCatIdx !== -1 && cols[subCatIdx] ? cols[subCatIdx].trim() : "";
      const description =
        descIdx !== -1 && cols[descIdx]
          ? cols[descIdx].trim()
          : `${name} — synced from myBillBook (${itemCode}).`;
      const subCategory = detectSubCategory(
        category,
        name,
        description,
        rawSubCat
      );
      const csvImageUrl = imgIdx !== -1 ? (cols[imgIdx] || "").trim() : "";

      if (!itemCode || !name || Number.isNaN(rawPrice) || rawPrice <= 0) {
        errors.push(`Row ${i + 1}: Invalid item code, name, or price.`);
        continue;
      }

      const pricePaise = Math.round(rawPrice * 100);
      const mrpPaise = Math.round(
        (Number.isNaN(rawMrp) || rawMrp < rawPrice ? rawPrice : rawMrp) * 100
      );

      parsedRows.push({
        itemCode,
        name,
        pricePaise,
        mrpPaise,
        stock,
        gstRate,
        category,
        subCategory,
        description,
        csvImageUrl,
      });
    }

    if (parsedRows.length === 0) {
      return NextResponse.json({ createdCount: 0, updatedCount: 0, errors });
    }

    // Fetch existing items in a single DB query for fast batch processing
    const existingList = await prisma.product.findMany({
      where: { itemCode: { in: parsedRows.map((r) => r.itemCode) } },
      select: { itemCode: true },
    });
    const existingSet = new Set(existingList.map((e) => e.itemCode));

    let createdCount = 0;
    let updatedCount = 0;

    // Process in parallel chunks of 10 to stay fast and avoid worker subrequest limits
    const CHUNK_SIZE = 10;
    for (let start = 0; start < parsedRows.length; start += CHUNK_SIZE) {
      const chunk = parsedRows.slice(start, start + CHUNK_SIZE);
      await Promise.all(
        chunk.map(async (row) => {
          if (existingSet.has(row.itemCode)) {
            await prisma.product.update({
              where: { itemCode: row.itemCode },
              data: {
                name: row.name,
                pricePaise: row.pricePaise,
                mrpPaise: row.mrpPaise,
                stock: row.stock,
                gstRate: row.gstRate,
                category: row.category,
                subCategory: row.subCategory,
                description: row.description,
                ...(row.csvImageUrl ? { imageUrl: row.csvImageUrl } : {}),
                isActive: true,
              },
            });
            updatedCount++;
          } else {
            await prisma.product.create({
              data: {
                itemCode: row.itemCode,
                name: row.name,
                slug: `${slugify(row.name)}-${slugify(row.itemCode)}`,
                description: row.description,
                category: row.category,
                subCategory: row.subCategory,
                mrpPaise: row.mrpPaise,
                pricePaise: row.pricePaise,
                gstRate: row.gstRate,
                stock: row.stock,
                imageUrl: row.csvImageUrl || "/products/anv-102.svg",
                isActive: true,
                // Excel-synced products stay in DB only until customer searches by code
                showInCatalog: false,
              },
            });
            createdCount++;
          }
        })
      );
    }

    revalidatePath("/", "layout");
    return NextResponse.json({
      createdCount,
      updatedCount,
      errors,
    });
  } catch (err) {
    console.error("myBillBook sync error:", err);
    const msg =
      err instanceof Error && err.message.includes("prisma")
        ? "Database error: ensure DATABASE_URL is set and tables are pushed."
        : err instanceof Error
          ? err.message
          : "Failed to parse and sync CSV";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
