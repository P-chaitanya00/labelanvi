import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureOfferTable } from "@/lib/ensure-offer-table";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureOfferTable();
    const now = new Date();
    const offer = await prisma.offer.findFirst({
      where: {
        isActive: true,
        expiresAt: { gt: now },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        description: true,
        bannerUrl: true,
        delaySecs: true,
        expiresAt: true,
      },
    });
    return NextResponse.json({ offer: offer ?? null });
  } catch (err) {
    console.error("Active offer error:", err);
    return NextResponse.json({ offer: null });
  }
}
