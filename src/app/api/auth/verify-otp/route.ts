import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  createCustomerSessionToken,
  CUSTOMER_COOKIE_NAME,
  hashOtp,
} from "@/lib/customer-auth";

const VerifyOtpSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "Phone number must be exactly 10 digits"),
  email: z
    .string()
    .trim()
    .email("Invalid email")
    .regex(
      /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
      "Invalid email format"
    ),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit OTP"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = VerifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid OTP input" },
        { status: 400 }
      );
    }

    const { phone, email, otp } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    const record = await prisma.otpVerification.findFirst({
      where: {
        phone,
        email: normalizedEmail,
        verified: false,
      },
      orderBy: { createdAt: "desc" },
    });

    if (!record) {
      return NextResponse.json(
        { error: "No active OTP found. Please request a new OTP." },
        { status: 400 }
      );
    }

    if (record.expiresAt < new Date()) {
      return NextResponse.json(
        { error: "OTP has expired. Please request a new OTP." },
        { status: 400 }
      );
    }

    if (record.attempts >= 5) {
      return NextResponse.json(
        { error: "Too many failed attempts. Please request a new OTP." },
        { status: 429 }
      );
    }

    const expectedHash = hashOtp(otp, phone);
    const a = Buffer.from(record.otpHash, "utf8");
    const b = Buffer.from(expectedHash, "utf8");

    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      await prisma.otpVerification.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      return NextResponse.json(
        { error: "Incorrect OTP. Please try again." },
        { status: 401 }
      );
    }

    await prisma.otpVerification.update({
      where: { id: record.id },
      data: { verified: true },
    });

    // Create or update CustomerUser account with their verified phone & details
    const existingByPhone = await prisma.customerUser.findUnique({
      where: { phone },
    });

    const user = existingByPhone
      ? await prisma.customerUser.update({
          where: { id: existingByPhone.id },
          data: { name: record.name, email: normalizedEmail },
        })
      : await prisma.customerUser.upsert({
          where: { email: normalizedEmail },
          update: { name: record.name, phone },
          create: {
            name: record.name,
            phone,
            email: normalizedEmail,
          },
        });

    const sessionUser = {
      id: user.id,
      name: user.name,
      phone: user.phone,
      email: user.email,
    };

    const token = createCustomerSessionToken(sessionUser);
    const res = NextResponse.json({ user: sessionUser });
    res.cookies.set(CUSTOMER_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch (err) {
    console.error("Verify OTP error:", err);
    return NextResponse.json(
      { error: "Verification failed. Please try again." },
      { status: 500 }
    );
  }
}
