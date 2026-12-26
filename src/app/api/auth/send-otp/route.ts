import crypto from "crypto";
import { NextResponse } from "next/server";
import { Resend } from "resend";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashOtp } from "@/lib/customer-auth";
import { getStoreConfig } from "@/lib/store-config";
import { escapeHtml } from "@/lib/format";

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

const LoginOtpSchema = z.object({
  mode: z.literal("LOGIN"),
  phone: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "Phone number must be exactly 10 digits"),
});

const SignupOtpSchema = z.object({
  mode: z.literal("SIGNUP"),
  name: z.string().trim().min(2, "Full name is required").max(80),
  phone: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "Phone number must be exactly 10 digits"),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .regex(EMAIL_REGEX, "Enter a valid personal or business email address"),
});

const RequestSchema = z.discriminatedUnion("mode", [
  LoginOtpSchema,
  SignupOtpSchema,
]);

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return email;
  const visible = local.slice(0, 2);
  return `${visible}${"*".repeat(Math.max(2, local.length - 2))}@${domain}`;
}

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const body = { mode: raw?.mode || "SIGNUP", ...raw };
    const parsed = RequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid details" },
        { status: 400 }
      );
    }

    let targetName = "";
    const targetPhone = parsed.data.phone;
    let targetEmail = "";
    let welcomeBackName: string | null = null;

    if (parsed.data.mode === "LOGIN") {
      const existingUser = await prisma.customerUser.findUnique({
        where: { phone: targetPhone },
      });
      if (!existingUser) {
        return NextResponse.json(
          {
            error: "No account found with this number. Please create a new account.",
            code: "ACCOUNT_NOT_FOUND",
          },
          { status: 404 }
        );
      }
      targetName = existingUser.name;
      targetEmail = existingUser.email.toLowerCase();
      welcomeBackName = existingUser.name;
    } else {
      targetName = parsed.data.name;
      targetEmail = parsed.data.email.toLowerCase();

      const existingByPhone = await prisma.customerUser.findUnique({
        where: { phone: targetPhone },
      });
      if (existingByPhone) {
        return NextResponse.json(
          {
            error: "Account already exists with this phone number. Please login instead.",
            code: "ACCOUNT_EXISTS",
          },
          { status: 409 }
        );
      }

      const existingByEmail = await prisma.customerUser.findUnique({
        where: { email: targetEmail },
      });
      if (existingByEmail) {
        return NextResponse.json(
          {
            error: "Account already exists with this email address. Please login instead.",
            code: "ACCOUNT_EXISTS",
          },
          { status: 409 }
        );
      }
    }

    const otp = String(crypto.randomInt(100000, 999999));
    const otpHash = hashOtp(otp, targetPhone);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Clean up expired or already-verified OTP records to keep DB lean
    await prisma.otpVerification.deleteMany({
      where: {
        OR: [{ expiresAt: { lt: new Date() } }, { verified: true }],
      },
    });

    await prisma.otpVerification.create({
      data: {
        name: targetName,
        phone: targetPhone,
        email: targetEmail,
        otpHash,
        expiresAt,
      },
    });

    const config = await getStoreConfig();
    const apiKey = process.env.RESEND_API_KEY;
    const fromEmail =
      process.env.RESEND_FROM_EMAIL ||
      `${config.storeName} <labelanvistudio@gmail.com>`;

    let sentViaEmail = false;

    if (apiKey && apiKey.trim().length > 0) {
      try {
        const resend = new Resend(apiKey);
        const { error } = await resend.emails.send({
          from: fromEmail,
          to: targetEmail,
          subject: `${otp} is your ${config.storeName} verification code`,
          html: `
            <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #EAE4D8;border-radius:12px;">
              <h2 style="margin:0 0 8px;color:#181614;">${escapeHtml(config.storeName)} Login Verification</h2>
              <p style="color:#625D56;font-size:14px;">Hi ${escapeHtml(targetName)}, use the 6-digit code below to verify your account (${escapeHtml(targetPhone)}):</p>
              <div style="margin:20px 0;padding:16px;background:#FAF7F0;border-radius:8px;text-align:center;font-family:monospace;font-size:28px;font-weight:700;letter-spacing:6px;color:#181614;">
                ${otp}
              </div>
              <p style="color:#625D56;font-size:12px;">This code expires in 10 minutes. If you did not request this, ignore this email.</p>
            </div>
          `,
        });
        if (!error) sentViaEmail = true;
      } catch (err) {
        console.error("OTP email send failed:", err);
      }
    }

    return NextResponse.json({
      sent: true,
      sentViaEmail,
      welcomeBackName,
      maskedEmail: maskEmail(targetEmail),
      ...(sentViaEmail ? {} : { testOtp: otp }),
    });
  } catch (err) {
    console.error("Send OTP error:", err);
    return NextResponse.json(
      { error: "Unable to send OTP right now." },
      { status: 500 }
    );
  }
}
