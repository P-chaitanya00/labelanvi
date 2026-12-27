"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  LogOut,
  MapPin,
  Package,
  Plus,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { useStoreConfig } from "./StoreConfigProvider";
import { COUNTRIES, getStatesForCountry } from "@/config/countries-states";
import { formatINR } from "@/lib/format";
import { buildCourierTrackingUrl } from "@/lib/couriers";

export interface CustomerProfile {
  id: string;
  name: string;
  phone: string;
  email: string;
}

interface CustomerOrderSummary {
  id: string;
  orderNumber: string;
  status: string;
  courierName?: string;
  trackingNumber?: string;
  trackingNote: string;
  totalPaise: number;
  createdAt: string;
  items: {
    id: string;
    itemCode: string;
    productName: string;
    quantity: number;
    lineTotalPaise: number;
  }[];
}

interface CustomerAddressSummary {
  id: string;
  recipientName: string;
  phone: string;
  shippingAddress: string;
  city: string;
  country?: string;
  state: string;
  pincode: string;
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
  const [mode, setMode] = useState<"LOGIN" | "SIGNUP">("LOGIN");
  const [step, setStep] = useState<"DETAILS" | "OTP">("DETAILS");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [challengeToken, setChallengeToken] = useState("");
  const [testOtp, setTestOtp] = useState<string | null>(null);
  const [welcomeBackName, setWelcomeBackName] = useState<string | null>(null);
  const [maskedEmail, setMaskedEmail] = useState<string | null>(null);
  const [noticeCode, setNoticeCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [myOrders, setMyOrders] = useState<CustomerOrderSummary[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState<
    CustomerAddressSummary[]
  >([]);
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [addrForm, setAddrForm] = useState({
    recipientName: "",
    phone: "",
    shippingAddress: "",
    city: "",
    country: "India",
    state: "Telangana",
    pincode: "",
  });
  const [addrSaving, setAddrSaving] = useState(false);
  const [addrMsg, setAddrMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !user) return;
    let cancelled = false;
    const id = requestAnimationFrame(() => setOrdersLoading(true));
    Promise.all([
      fetch("/api/auth/orders", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch("/api/auth/addresses", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
    ])
      .then(([ordersData, addrData]) => {
        if (cancelled) return;
        if (Array.isArray(ordersData?.orders)) {
          setMyOrders(ordersData.orders);
        }
        if (Array.isArray(addrData?.addresses)) {
          setSavedAddresses(addrData.addresses);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setOrdersLoading(false);
      });
    return () => {
      cancelled = true;
      cancelAnimationFrame(id);
    };
  }, [open, user]);

  if (!open) return null;

  function handleClose() {
    setError(null);
    setNoticeCode(null);
    onClose();
  }

  const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

  function switchMode(nextMode: "LOGIN" | "SIGNUP") {
    setMode(nextMode);
    setStep("DETAILS");
    setError(null);
    setNoticeCode(null);
    setOtp("");
    setTestOtp(null);
    setWelcomeBackName(null);
    setMaskedEmail(null);
  }

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNoticeCode(null);
    setTestOtp(null);
    setWelcomeBackName(null);

    if (!/^\d{10}$/.test(phone)) {
      setError("Please enter an exact 10-digit mobile number (numbers only).");
      return;
    }

    if (mode === "SIGNUP") {
      if (name.trim().length < 2) {
        setError("Please enter your full name.");
        return;
      }
      if (!EMAIL_REGEX.test(email.trim())) {
        setError("Please enter a valid personal or business email address.");
        return;
      }
    }

    setLoading(true);
    try {
      const payload =
        mode === "LOGIN"
          ? { mode: "LOGIN", phone }
          : { mode: "SIGNUP", name: name.trim(), phone, email: email.trim() };

      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not send OTP.");
        setNoticeCode(data.code || null);
        return;
      }
      if (data.challengeToken) {
        setChallengeToken(data.challengeToken);
      }
      if (data.welcomeBackName) {
        setWelcomeBackName(data.welcomeBackName);
      }
      if (data.maskedEmail) {
        setMaskedEmail(data.maskedEmail);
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
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          email: mode === "SIGNUP" ? email.trim() : "",
          otp,
          challengeToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "OTP verification failed.");
        return;
      }
      onAuthChange(data.user);
      setStep("DETAILS");
      setOtp("");
      setChallengeToken("");
      setTestOtp(null);
      setWelcomeBackName(null);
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

  async function handleSaveAddress(e: React.FormEvent) {
    e.preventDefault();
    setAddrMsg(null);
    setAddrSaving(true);
    try {
      const res = await fetch("/api/auth/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(addrForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setAddrMsg(data.error || "Could not save address.");
        return;
      }
      setSavedAddresses(Array.isArray(data.addresses) ? data.addresses : []);
      setAddrForm({
        recipientName: user?.name || "",
        phone: user?.phone || "",
        shippingAddress: "",
        city: "",
        country: "India",
        state: "Telangana",
        pincode: "",
      });
      setShowAddAddress(false);
      setAddrMsg("Address saved to your account.");
    } catch {
      setAddrMsg("Network error while saving address.");
    } finally {
      setAddrSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Customer Account"
      onClick={handleClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 text-[var(--text-primary)] shadow-2xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-3.5">
          <span
            style={{ fontFamily: "var(--font-brand)" }}
            className="text-xs font-bold tracking-[0.16em] text-[var(--accent-primary)] uppercase"
          >
            {config.storeName} Account
          </span>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close login modal"
            className="anvi-interactive inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {user ? (
          <div className="mt-5">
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

            {/* Saved Customer Orders */}
            <div className="mt-5">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[var(--text-primary)] uppercase">
                  <Package className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  <span>My Previous Orders ({myOrders.length})</span>
                </h3>
                <button
                  type="button"
                  disabled={ordersLoading}
                  onClick={() => {
                    setOrdersLoading(true);
                    fetch("/api/auth/orders", { cache: "no-store" })
                      .then((r) => (r.ok ? r.json() : null))
                      .then((d) => {
                        if (Array.isArray(d?.orders)) setMyOrders(d.orders);
                      })
                      .catch(() => {})
                      .finally(() => setOrdersLoading(false));
                  }}
                  className="text-[11px] font-medium text-[var(--accent-primary)] hover:underline disabled:opacity-50"
                >
                  {ordersLoading ? "Refreshing..." : "Refresh"}
                </button>
              </div>

              {ordersLoading ? (
                <p className="mt-3 text-xs text-[var(--text-secondary)]">
                  Loading your orders...
                </p>
              ) : myOrders.length === 0 ? (
                <p className="mt-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 text-xs text-[var(--text-secondary)]">
                  No orders yet. Orders you place with your account will appear
                  here automatically.
                </p>
              ) : (
                <div className="mt-3 max-h-56 space-y-2.5 overflow-y-auto pr-1">
                  {myOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-[var(--text-primary)]">
                          {ord.orderNumber}
                        </span>
                        <span className="rounded-full bg-[var(--accent-primary)]/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--accent-primary)]">
                          {ord.status}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                        {new Date(ord.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}{" "}
                        &middot;{" "}
                        <strong className="text-[var(--text-primary)]">
                          {formatINR(ord.totalPaise)}
                        </strong>
                      </p>
                      <div className="mt-1.5 space-y-0.5 text-[11px] text-[var(--text-secondary)]">
                        {ord.items.map((it) => (
                          <p key={it.id} className="truncate">
                            {it.itemCode} &middot; {it.productName} &times;{" "}
                            {it.quantity}
                          </p>
                        ))}
                      </div>
                      {(ord.courierName || ord.trackingNumber) && (
                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[11px]">
                          <span className="font-medium text-[var(--text-primary)]">
                            {ord.courierName || "Courier"}
                            {ord.trackingNumber ? (
                              <>
                                {" "}
                                &middot; AWB:{" "}
                                <span className="font-mono font-semibold">
                                  {ord.trackingNumber}
                                </span>
                              </>
                            ) : null}
                          </span>
                          {(() => {
                            const trackUrl = buildCourierTrackingUrl(
                              ord.courierName,
                              ord.trackingNumber
                            );
                            return trackUrl ? (
                              <a
                                href={trackUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-semibold text-[var(--accent-primary)] underline underline-offset-2"
                              >
                                Track via {ord.courierName} &rarr;
                              </a>
                            ) : null;
                          })()}
                        </div>
                      )}
                      {ord.trackingNote && (
                        <p className="mt-1.5 rounded bg-[var(--bg-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--accent-primary)]">
                          Note: {ord.trackingNote}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4 border-t border-[var(--border-hairline)] pt-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Saved Delivery Addresses ({savedAddresses.length})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddAddress((v) => !v);
                    setAddrMsg(null);
                    setAddrForm((prev) => ({
                      ...prev,
                      recipientName: prev.recipientName || user.name,
                      phone: prev.phone || user.phone,
                    }));
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline"
                >
                  <Plus className="h-3 w-3" />
                  <span>
                    {showAddAddress
                      ? "Cancel"
                      : "Add Another Address & Phone"}
                  </span>
                </button>
              </div>

              {addrMsg && (
                <p className="mt-2 text-[11px] font-medium text-[var(--accent-primary)]">
                  {addrMsg}
                </p>
              )}

              {showAddAddress && (
                <form
                  onSubmit={handleSaveAddress}
                  className="mt-2.5 space-y-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 text-xs"
                >
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      required
                      placeholder="Recipient Name"
                      value={addrForm.recipientName}
                      onChange={(e) =>
                        setAddrForm({
                          ...addrForm,
                          recipientName: e.target.value,
                        })
                      }
                      className="h-9 rounded-lg border border-[var(--border-strong)] bg-white px-2.5 text-xs"
                    />
                    <input
                      required
                      type="tel"
                      inputMode="numeric"
                      pattern="\d{10}"
                      maxLength={10}
                      placeholder="10-digit Phone"
                      value={addrForm.phone}
                      onChange={(e) =>
                        setAddrForm({
                          ...addrForm,
                          phone: e.target.value.replace(/\D/g, "").slice(0, 10),
                        })
                      }
                      className="h-9 rounded-lg border border-[var(--border-strong)] bg-white px-2.5 font-mono text-xs"
                    />
                  </div>
                  <input
                    required
                    placeholder="Street Address / House No."
                    value={addrForm.shippingAddress}
                    onChange={(e) =>
                      setAddrForm({
                        ...addrForm,
                        shippingAddress: e.target.value,
                      })
                    }
                    className="h-9 w-full rounded-lg border border-[var(--border-strong)] bg-white px-2.5 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      required
                      value={addrForm.country}
                      onChange={(e) => {
                        const nextCountry = e.target.value;
                        const states = getStatesForCountry(nextCountry);
                        setAddrForm({
                          ...addrForm,
                          country: nextCountry,
                          state: states[0] || "",
                        });
                      }}
                      className="h-9 rounded-lg border border-[var(--border-strong)] bg-white px-2 text-xs"
                    >
                      {COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <select
                      required
                      value={addrForm.state}
                      onChange={(e) =>
                        setAddrForm({ ...addrForm, state: e.target.value })
                      }
                      className="h-9 rounded-lg border border-[var(--border-strong)] bg-white px-2 text-xs"
                    >
                      <option value="" disabled>
                        Select state
                      </option>
                      {getStatesForCountry(addrForm.country).map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      required
                      placeholder="City"
                      value={addrForm.city}
                      onChange={(e) =>
                        setAddrForm({ ...addrForm, city: e.target.value })
                      }
                      className="h-9 rounded-lg border border-[var(--border-strong)] bg-white px-2.5 text-xs"
                    />
                    <input
                      required
                      placeholder={
                        addrForm.country === "India"
                          ? "PIN (6 digits)"
                          : "Postal Code"
                      }
                      pattern={addrForm.country === "India" ? "\\d{6}" : undefined}
                      maxLength={addrForm.country === "India" ? 6 : 12}
                      value={addrForm.pincode}
                      onChange={(e) =>
                        setAddrForm({
                          ...addrForm,
                          pincode:
                            addrForm.country === "India"
                              ? e.target.value.replace(/\D/g, "").slice(0, 6)
                              : e.target.value.slice(0, 12),
                        })
                      }
                      className="h-9 rounded-lg border border-[var(--border-strong)] bg-white px-2.5 font-mono text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={addrSaving}
                    className="w-full rounded-full bg-[var(--accent-primary)] py-2 text-[11px] font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
                  >
                    {addrSaving ? "Saving..." : "Save Address"}
                  </button>
                </form>
              )}

              {savedAddresses.length > 0 && (
                <div className="mt-2 max-h-32 space-y-1.5 overflow-y-auto pr-1">
                  {savedAddresses.map((addr) => (
                    <div
                      key={addr.id}
                      className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2 text-[11px]"
                    >
                      <p className="font-semibold text-[var(--text-primary)]">
                        {addr.recipientName} &middot;{" "}
                        <span className="font-mono">{addr.phone}</span>
                      </p>
                      <p className="text-[var(--text-secondary)]">
                        {addr.shippingAddress}, {addr.city}, {addr.state} -{" "}
                        {addr.pincode}
                      </p>
                    </div>
                  ))}
                </div>
              )}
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
          <div className="mt-4">
            {/* Login / Sign Up Mode Switcher */}
            <div className="mb-5 grid grid-cols-2 gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
              <button
                type="button"
                onClick={() => switchMode("LOGIN")}
                className={`h-9 w-full rounded-full text-xs font-semibold transition-colors ${
                  mode === "LOGIN"
                    ? "bg-[var(--bg-dark)] text-white shadow-sm"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => switchMode("SIGNUP")}
                className={`h-9 w-full rounded-full text-xs font-semibold transition-colors ${
                  mode === "SIGNUP"
                    ? "bg-[var(--bg-dark)] text-white shadow-sm"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Sign Up
              </button>
            </div>

            <h2 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
              {step === "OTP"
                ? "Verify OTP"
                : mode === "LOGIN"
                  ? "Customer Login"
                  : "Create New Account"}
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {step === "OTP"
                ? `Enter the 6-digit OTP sent to ${maskedEmail || email || "your registered email"}.`
                : mode === "LOGIN"
                  ? "Enter your registered 10-digit mobile number to sign in."
                  : `New to ${config.storeName}? Fill your details below (one account per mobile number).`}
            </p>

            {welcomeBackName && step === "OTP" && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
                <Sparkles className="h-4 w-4 shrink-0 text-emerald-700" />
                <span>Welcome back, {welcomeBackName}!</span>
              </div>
            )}

            {error && (
              <div className="mt-4 rounded-xl border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 px-3.5 py-2.5 text-xs font-medium text-[var(--status-danger)]">
                <p>{error}</p>
                {noticeCode === "ACCOUNT_NOT_FOUND" && (
                  <button
                    type="button"
                    onClick={() => switchMode("SIGNUP")}
                    className="mt-1.5 font-semibold text-[var(--accent-primary)] underline underline-offset-4"
                  >
                    Create New Account &rarr;
                  </button>
                )}
                {noticeCode === "ACCOUNT_EXISTS" && (
                  <button
                    type="button"
                    onClick={() => switchMode("LOGIN")}
                    className="mt-1.5 font-semibold text-[var(--accent-primary)] underline underline-offset-4"
                  >
                    Switch to Login &rarr;
                  </button>
                )}
              </div>
            )}

            {step === "DETAILS" ? (
              <form onSubmit={handleSendOtp} className="mt-5 space-y-3.5">
                {mode === "SIGNUP" && (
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
                )}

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

                {mode === "SIGNUP" && (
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
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="anvi-interactive mt-2 h-11 w-full rounded-full bg-[var(--accent-primary)] text-xs font-semibold tracking-wider text-white uppercase hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
                >
                  {loading
                    ? "Checking..."
                    : mode === "LOGIN"
                      ? "Verify & Send OTP"
                      : "Create Account & Send OTP"}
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
                    maxLength={6}
                    value={otp}
                    onChange={(e) =>
                      setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="123456"
                    className="h-11 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3.5 text-center font-mono text-lg tracking-[0.35em] text-[var(--text-primary)]"
                  />
                </div>

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setStep("DETAILS");
                      setOtp("");
                      setError(null);
                    }}
                    className="anvi-interactive h-11 rounded-full border border-[var(--border-strong)] px-4 text-xs font-medium"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="anvi-interactive h-11 flex-1 rounded-full bg-[var(--accent-primary)] text-xs font-semibold tracking-wider text-white uppercase hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
                  >
                    {loading ? "Verifying..." : "Verify & Sign In"}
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
