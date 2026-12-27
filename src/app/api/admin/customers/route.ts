import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/auth";
import { ensureCustomerColumns } from "@/lib/ensure-customer-columns";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await ensureCustomerColumns();
  const count = await prisma.customerUser.count();
  return NextResponse.json({ count });
}

export async function DELETE() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await ensureCustomerColumns();
  const deleted = await prisma.customerUser.deleteMany({});
  return NextResponse.json({ deletedCount: deleted.count });
}
