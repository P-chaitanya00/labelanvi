import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/auth";
import { ensureOfferTable } from "@/lib/ensure-offer-table";

export const dynamic = "force-dynamic";

const CreateOfferSchema = z.object({
  title: z.string().trim().min(1, "Offer title is required").max(120),
  description: z.string().trim().max(300).optional().default(""),
  bannerUrl: z.string().trim().min(1, "Offer banner image is required"),
  delaySecs: z.number().int().min(1).max(120).optional().default(15),
  days: z.number().int().min(0).max(365).optional().default(0),
  hours: z.number().int().min(0).max(23).optional().default(0),
  minutes: z.number().int().min(0).max(59).optional().default(0),
  seconds: z.number().int().min(0).max(59).optional().default(0),
});

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await ensureOfferTable();
  const offers = await prisma.offer.findMany({
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(
    { offers },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    await ensureOfferTable();
    const body = await req.json();
    const parsed = CreateOfferSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid offer details" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const totalSeconds =
      d.days * 86400 + d.hours * 3600 + d.minutes * 60 + d.seconds;

    if (totalSeconds <= 0) {
      return NextResponse.json(
        { error: "Please set a time limit greater than 0 (days/hrs/mins/secs)." },
        { status: 400 }
      );
    }

    const expiresAt = new Date(Date.now() + totalSeconds * 1000);
    const offer = await prisma.offer.create({
      data: {
        title: d.title,
        description: d.description,
        bannerUrl: d.bannerUrl,
        delaySecs: d.delaySecs,
        expiresAt,
        isActive: true,
      },
    });

    return NextResponse.json({ offer }, { status: 201 });
  } catch (err) {
    console.error("Create offer error:", err);
    return NextResponse.json(
      { error: "Failed to create offer." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    await ensureOfferTable();
    const body = await req.json();
    const id = typeof body?.id === "string" ? body.id : "";
    const isActive = Boolean(body?.isActive);
    if (!id) {
      return NextResponse.json({ error: "Offer id is required" }, { status: 400 });
    }
    const offer = await prisma.offer.update({
      where: { id },
      data: { isActive },
    });
    return NextResponse.json({ offer });
  } catch (err) {
    console.error("Update offer error:", err);
    return NextResponse.json(
      { error: "Failed to update offer." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    await ensureOfferTable();
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Offer id is required" }, { status: 400 });
    }
    await prisma.offer.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete offer error:", err);
    return NextResponse.json(
      { error: "Failed to delete offer." },
      { status: 500 }
    );
  }
}
