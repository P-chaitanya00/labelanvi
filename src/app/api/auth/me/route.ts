import { NextResponse } from "next/server";
import {
  CUSTOMER_COOKIE_NAME,
  getAuthenticatedCustomer,
} from "@/lib/customer-auth";

export async function GET() {
  const user = await getAuthenticatedCustomer();
  return NextResponse.json({ user });
}

export async function POST() {
  const res = NextResponse.json({ user: null });
  res.cookies.set(CUSTOMER_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
