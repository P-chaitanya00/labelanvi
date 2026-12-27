import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  createCustomerSessionToken,
  CUSTOMER_COOKIE_NAME,
  hashOtp,
  OTP_CHALLENGE_COOKIE_NAME,
  verifyOtpChallengeToken,
} from "@/lib/customer-auth";
import { ensureCustomerColumns } from "@/lib/ensure-customer-columns";

const VerifyOtpSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "Phone number must be exactly 10 digits"),
  email: z.string().trim().optional().default(""),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit OTP"),
  challengeToken: z.string().trim().optional().default(""),
});

export async function POST(req: Request) {
  try {
    await ensureCustomerColumns();
    const body = await req.json();
    const parsed = VerifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid OTP input" },
        { status: 400 }
      );
    }

    const { phone, otp, challengeToken: bodyChallengeToken } = parsed.data;
    const cookieStore = await cookies();
    const challengeToken =
      cookieStore.get(OTP_CHALLENGE_COOKIE_NAME)?.value ||
      bodyChallengeToken ||
      undefined;
    const challenge = verifyOtpChallengeToken(challengeToken);

    if (!challenge || challenge.phone !== phone) {
      return NextResponse.json(
        { error: "OTP expired or not found. Please request a new OTP." },
        { status: 400 }
      );
    }

    const expectedHash = hashOtp(otp, phone);
    const a = Buffer.from(challenge.otpHash, "utf8");
    const b = Buffer.from(expectedHash, "utf8");

    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return NextResponse.json(
        { error: "Incorrect OTP. Please try again." },
        { status: 401 }
      );
    }

    const verifiedEmail = challenge.email.toLowerCase();

    // Reuse the single CustomerUser record per phone number
    const existingByPhone = await prisma.customerUser.findUnique({
      where: { phone },
    });

    const user = existingByPhone
      ? await prisma.customerUser.update({
          where: { id: existingByPhone.id },
          data: { name: challenge.name, email: verifiedEmail },
        })
      : await prisma.customerUser.upsert({
          where: { email: verifiedEmail },
          update: { name: challenge.name, phone },
          create: {
            name: challenge.name,
            phone,
            email: verifiedEmail,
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
    res.cookies.delete(OTP_CHALLENGE_COOKIE_NAME);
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
      { error: "Unable to verify OTP." },
      { status: 500 }
    );
  }
}
