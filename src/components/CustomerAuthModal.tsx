"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, LogOut, ShieldCheck, User, X } from "lucide-react";
import { useStoreConfig } from "./StoreConfigProvider";

export interface CustomerProfile {
  id: string;
  name: string;
  phone: string;
  email: string;
}

export function CustomerAuthModal({
  open,
  onClose,
  user,
  onAuthChange,
}: {
  open: boolean;
  onClose: () => void;
  user: CustomerProfile | null;
  onAuthChange: (user: CustomerProfile | null) => void;
}) {
  const config = useStoreConfig();
  const [step, setStep] = useState<"DETAILS" | "OTP">("DETAILS");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [testOtp, setTestOtp] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setTestOtp(null);

    if (!/^\d{10}$/.test(phone)) {
      setError("Please enter an exact 10-digit mobile number (numbers only).");
      return;
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      setError("Please enter a valid personal or business email address.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not send OTP.");
        return;
      }
      if (data.testOtp) {
        setTestOtp(data.testOtp);
      }
      setStep("OTP");
    } catch {
      setError("Network error while sending OTP.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, email, otp }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "OTP verification failed.");
        return;
      }
      onAuthChange(data.user);
      setStep("DETAILS");
      setOtp("");
      setTestOtp(null);
      onClose();
    } catch {
      setError("Network error while verifying OTP.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/me", { method: "POST" });
    onAuthChange(null);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Customer Account"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 text-[var(--text-primary)] sm:p-7">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close login modal"
          className="anvi-interactive absolute top-4 right-4 rounded-full p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
        >
          <X className="h-5 w-5" />
        </button>

        {user ? (
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--accent-primary)]">
                <User className="h-5 w-5" />
              </div>
              <div>
                <p className="font-serif text-xl font-semibold text-[var(--text-primary)]">
                  {user.name}
                </p>
                <p className="inline-flex items-center gap-1 text-xs text-[var(--status-success)]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Verified {config.storeName} Account</span>
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 text-xs">
              <p>
                <span className="text-[var(--text-secondary)]">Mobile: </span>
                <span className="font-mono font-medium">{user.phone}</span>
              </p>
              <p>
                <span className="text-[var(--text-secondary)]">Email: </span>
                <span className="font-medium">{user.email}</span>
              </p>
            </div>

            <div className="mt-5 flex gap-3">
              <Link
                href="/track"
                onClick={onClose}
                className="anvi-interactive flex-1 rounded-full border border-[var(--border-strong)] py-2.5 text-center text-xs font-medium hover:border-[var(--accent-primary)]"
              >
                Track Orders
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="anvi-interactive inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--bg-dark)] px-5 py-2.5 text-xs font-medium text-white hover:bg-[var(--status-danger)]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        ) : (
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
              {step === "DETAILS" ? "Sign In or Create Account" : "Verify OTP"}
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {step === "DETAILS"
                ? `Enter your details to receive a 6-digit verification code from ${config.storeName}.`
                : `Enter the 6-digit OTP sent to ${email}.`}
            </p>

            {error && (
              <p className="mt-4 rounded-xl border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 px-3.5 py-2.5 text-xs font-medium text-[var(--status-danger)]">
                {error}
              </p>
            )}

            {step === "DETAILS" ? (
              <form onSubmit={handleSendOtp} className="mt-5 space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-primary)]">
                    Full Name
                  </label>
                  <input
                    required
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Aarav Sharma"
                    className="h-11 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-primary)]">
                    10-Digit Mobile Number
                  </label>
                  <input
                    required
                    type="tel"
                    inputMode="numeric"
                    pattern="\d{10}"
                    maxLength={10}
                    value={phone}
                    onChange={(e) =>
                      setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                    }
                    placeholder="9876543210"
                    className="h-11 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3.5 font-mono text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-primary)]">
                    Email Address
                  </label>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="aarav@example.in"
                    className="h-11 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="anvi-interactive mt-2 h-11 w-full rounded-full bg-[var(--accent-primary)] text-xs font-semibold tracking-wider text-white uppercase hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
                >
                  {loading ? "Sending OTP..." : "Send OTP"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
                {testOtp && (
                  <div className="flex items-center gap-2 rounded-xl border border-[var(--accent-gold)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                    <span>
                      Test Mode OTP:{" "}
                      <strong className="font-mono text-sm tracking-widest">
                        {testOtp}
                      </strong>
                    </span>
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-primary)]">
                    6-Digit OTP
                  </label>
                  <input
                    required
                    type="text"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                    placeholder="123456"
                    className="h-12 w-full rounded-lg border border-[var(--border-strong)] bg-white px-4 text-center font-mono text-xl font-semibold tracking-[0.4em] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || otp.length !== 6}
                  className="anvi-interactive h-11 w-full rounded-full bg-[var(--accent-primary)] text-xs font-semibold tracking-wider text-white uppercase hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
                >
                  {loading ? "Verifying..." : "Verify & Create Account"}
                </button>

                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                  <button
                    type="button"
                    onClick={() => {
                      setStep("DETAILS");
                      setOtp("");
                      setError(null);
                    }}
                    className="underline underline-offset-4 hover:text-[var(--text-primary)]"
                  >
                    Edit Details
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleSendOtp}
                    className="underline underline-offset-4 hover:text-[var(--accent-primary)]"
                  >
                    Resend OTP
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
