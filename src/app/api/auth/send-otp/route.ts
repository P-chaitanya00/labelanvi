import crypto from "crypto";
import { NextResponse } from "next/server";
import { Resend } from "resend";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashOtp } from "@/lib/customer-auth";
import { getStoreConfig } from "@/lib/store-config";
import { escapeHtml } from "@/lib/format";

const SendOtpSchema = z.object({
  name: z.string().trim().min(2, "Full name is required").max(80),
  phone: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "Phone number must be exactly 10 digits"),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .regex(
      /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
      "Enter a valid personal or business email address"
    ),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = SendOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid details" },
        { status: 400 }
      );
    }

    const { name, phone, email } = parsed.data;
    const normalizedEmail = email.toLowerCase();
    const otp = String(crypto.randomInt(100000, 999999));
    const otpHash = hashOtp(otp, phone);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    await prisma.otpVerification.create({
      data: {
        name,
        phone,
        email: normalizedEmail,
        otpHash,
        expiresAt,
      },
    });

    const config = await getStoreConfig();
    const apiKey = process.env.RESEND_API_KEY;
    const fromEmail =
      process.env.RESEND_FROM_EMAIL || `${config.storeName} <orders@anvi.in>`;

    let sentViaEmail = false;

    if (apiKey && apiKey.trim().length > 0) {
      try {
        const resend = new Resend(apiKey);
        const { error } = await resend.emails.send({
          from: fromEmail,
          to: normalizedEmail,
          subject: `${otp} is your ${config.storeName} verification code`,
          html: `
            <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #EAE4D8;border-radius:12px;">
              <h2 style="margin:0 0 8px;color:#181614;">${escapeHtml(config.storeName)} Login Verification</h2>
              <p style="color:#625D56;font-size:14px;">Hi ${escapeHtml(name)}, use the 6-digit code below to verify your account (${escapeHtml(phone)}):</p>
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
      // Only return preview OTP when live email provider is not configured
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
