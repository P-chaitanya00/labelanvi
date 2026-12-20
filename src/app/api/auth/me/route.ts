import { NextResponse } from "next/server";
import {
  CUSTOMER_COOKIE_NAME,
  getAuthenticatedCustomer,
} from "@/lib/customer-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getAuthenticatedCustomer();
  return NextResponse.json(
    { user },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    }
  );
}

export async function POST() {
  const res = NextResponse.json(
    { user: null },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    }
  );
  res.cookies.set(CUSTOMER_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
