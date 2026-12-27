import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedCustomer } from "@/lib/customer-auth";
import {
  ensureCustomerColumns,
  parseSavedAddresses,
  saveAddressForCustomer,
} from "@/lib/ensure-customer-columns";

export const dynamic = "force-dynamic";

const AddAddressSchema = z
  .object({
    recipientName: z.string().trim().min(2, "Full name is required").max(100),
    phone: z
      .string()
      .trim()
      .regex(/^\d{10}$/, "Phone number must be exactly 10 digits"),
    shippingAddress: z
      .string()
      .trim()
      .min(5, "Complete street address is required")
      .max(300),
    city: z.string().trim().min(2, "City is required").max(80),
    country: z.string().trim().min(2).max(80).optional().default("India"),
    state: z.string().trim().min(2, "State is required").max(80),
    pincode: z
      .string()
      .trim()
      .min(3, "Enter a valid PIN / Postal code")
      .max(12, "Enter a valid PIN / Postal code"),
  })
  .refine((d) => d.country !== "India" || /^\d{6}$/.test(d.pincode), {
    message: "Enter a valid 6-digit Indian PIN code",
    path: ["pincode"],
  });

export async function GET() {
  const user = await getAuthenticatedCustomer();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await ensureCustomerColumns();
  const customer = await prisma.customerUser.findUnique({
    where: { id: user.id },
    select: { addressesJson: true },
  });

  const addresses = parseSavedAddresses(customer?.addressesJson);
  return NextResponse.json(
    { addresses },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: Request) {
  const user = await getAuthenticatedCustomer();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = AddAddressSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid address details" },
        { status: 400 }
      );
    }

    const result = await saveAddressForCustomer(user.id, parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error("Save address error:", err);
    return NextResponse.json(
      { error: "Unable to save address right now." },
      { status: 500 }
    );
  }
}
