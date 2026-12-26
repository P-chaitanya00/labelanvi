import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/auth";
import { ensureCustomizationTable } from "@/lib/ensure-customization-table";

export const dynamic = "force-dynamic";

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

const CreateCustomizationSchema = z.object({
  customerName: z.string().trim().min(2, "Please enter your full name").max(100),
  phone: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "Phone number must be exactly 10 digits"),
  email: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine(
      (val) => !val || EMAIL_REGEX.test(val),
      "Please enter a valid email address"
    ),
  itemCode: z.string().trim().max(40).optional().default(""),
  productName: z.string().trim().max(150).optional().default(""),
  requirements: z
    .string()
    .trim()
    .min(5, "Please describe your customization requirements")
    .max(1500),
});

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await ensureCustomizationTable();
  const requests = await prisma.customizationRequest.findMany({
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(
    { requests },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: Request) {
  try {
    await ensureCustomizationTable();
    const body = await req.json();
    const parsed = CreateCustomizationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid customization details" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const created = await prisma.customizationRequest.create({
      data: {
        customerName: d.customerName,
        phone: d.phone,
        email: d.email,
        itemCode: d.itemCode,
        productName: d.productName,
        requirements: d.requirements,
        status: "NEW",
      },
    });

    return NextResponse.json({ request: created }, { status: 201 });
  } catch (err) {
    console.error("Create customization error:", err);
    return NextResponse.json(
      { error: "Failed to submit customization request." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    await ensureCustomizationTable();
    const body = await req.json();
    const id = typeof body?.id === "string" ? body.id : "";
    const status = typeof body?.status === "string" ? body.status : "REVIEWED";
    if (!id) {
      return NextResponse.json({ error: "Request id required" }, { status: 400 });
    }
    const updated = await prisma.customizationRequest.update({
      where: { id },
      data: { status },
    });
    return NextResponse.json({ request: updated });
  } catch (err) {
    console.error("Update customization error:", err);
    return NextResponse.json(
      { error: "Failed to update status." },
      { status: 500 }
    );
  }
}
