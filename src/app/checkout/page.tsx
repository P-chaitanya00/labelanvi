"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Lock,
  Mail,
  MapPin,
  Plus,
  Printer,
  ShieldCheck,
  Tag,
  X,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { CartDrawer } from "@/components/CartDrawer";
import { CustomerAuthModal } from "@/components/CustomerAuthModal";
import { useCustomerAuth } from "@/components/CustomerAuthProvider";
import { useCart } from "@/components/CartProvider";
import { useStoreConfig } from "@/components/StoreConfigProvider";
import { COUNTRIES, getStatesForCountry } from "@/config/countries-states";
import { formatINR } from "@/lib/format";
import { calculateShippingBreakdown } from "@/lib/shipping";

interface ConfirmedOrder {
  id: string;
  orderNumber: string;
  razorpayPaymentId: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  state: string;
  pincode: string;
  subtotalPaise: number;
  discountPaise?: number;
  couponCode?: string;
  gstPaise: number;
  shippingPaise: number;
  totalPaise: number;
  items: {
    id: string;
    itemCode: string;
    productName: string;
    quantity: number;
    unitPricePaise: number;
    lineTotalPaise: number;
  }[];
}

interface AvailableCoupon {
  id: string;
  code: string;
  title: string;
  ruleType: string;
  minItems: number;
  minOrderPaise: number;
  discountType: string;
  discountValue: number;
  expiresAt: string | null;
}

interface SavedAddress {
  id: string;
  recipientName: string;
  phone: string;
  shippingAddress: string;
  city: string;
  country?: string;
  state: string;
  pincode: string;
}

export default function CheckoutPage() {
  const { items, subtotalPaise, clearCart } = useCart();
  const { user, setUser } = useCustomerAuth();
  const config = useStoreConfig();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(
    null
  );
  const [addingNewAddress, setAddingNewAddress] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);

  const [form, setForm] = useState({
    customerName: "",
    customerEmail: "",
    customerPhone: "",
    shippingAddress: "",
    city: "",
    country: "India",
    state: "Telangana",
    pincode: "",
  });

  const [idempotencyKey] = useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `idemp-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );

  useEffect(() => {
    if (user) {
      let active = true;
      fetch("/api/auth/addresses", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!active) return;
          const list: SavedAddress[] = Array.isArray(d?.addresses)
            ? d.addresses
            : [];
          setSavedAddresses(list);
          if (list.length > 0) {
            const first = list[0];
            setSelectedAddressId(first.id);
            setForm((prev) => ({
              ...prev,
              customerName: first.recipientName || user.name,
              customerEmail: user.email || prev.customerEmail,
              customerPhone: first.phone || user.phone,
              shippingAddress: first.shippingAddress,
              city: first.city,
              country: first.country || "India",
              state: first.state,
              pincode: first.pincode,
            }));
          } else {
            setForm((prev) => ({
              ...prev,
              customerName: user.name || prev.customerName,
              customerEmail: user.email || prev.customerEmail,
              customerPhone: user.phone || prev.customerPhone,
            }));
          }
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }

    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.user) {
          setUser(d.user);
          setForm((prev) => ({
            ...prev,
            customerName: d.user.name || prev.customerName,
            customerEmail: d.user.email || prev.customerEmail,
            customerPhone: d.user.phone || prev.customerPhone,
          }));
        } else if (items.length > 0) {
          setAuthModalOpen(true);
        }
      })
      .catch(() => {});
  }, [user, setUser, items.length]);

  const [loading, setLoading] = useState(false);
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [awaitingRzpOrder, setAwaitingRzpOrder] = useState<{
    orderId: string;
    orderNumber: string;
    contact: string;
  } | null>(null);
  const [pendingOrder, setPendingOrder] = useState<{
    id: string;
    orderNumber: string;
    totalPaise: number;
  } | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrder | null>(
    null
  );
  const [availableCoupons, setAvailableCoupons] = useState<AvailableCoupon[]>(
    []
  );
  const [completedOrderCount, setCompletedOrderCount] = useState<number | null>(
    null
  );
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    title: string;
    discountPaise: number;
  } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  const totalQty = useMemo(
    () => items.reduce((sum, i) => sum + i.quantity, 0),
    [items]
  );

  useEffect(() => {
    fetch("/api/coupons/validate", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.coupons)) setAvailableCoupons(d.coupons);
        if (typeof d?.completedOrders === "number") {
          setCompletedOrderCount(d.completedOrders);
        } else {
          setCompletedOrderCount(null);
        }
      })
      .catch(() => {});
  }, [user]);

  async function handleApplyCoupon(codeOverride?: string) {
    const code = (codeOverride ?? couponInput).trim().toUpperCase();
    if (!code) return;
    setCouponError(null);
    setApplyingCoupon(true);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          subtotalPaise,
          totalQty: Math.max(1, totalQty),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCouponError(data.error || "Coupon cannot be applied.");
        setAppliedCoupon(null);
        return;
      }
      setCouponInput(data.couponCode);
      setAppliedCoupon({
        code: data.couponCode,
        title: data.title || data.couponCode,
        discountPaise: data.discountPaise || 0,
      });
    } catch {
      setCouponError("Unable to validate coupon right now.");
    } finally {
      setApplyingCoupon(false);
    }
  }

  // Re-validate applied coupon whenever cart subtotal or item count changes
  const appliedCode = appliedCoupon?.code;
  useEffect(() => {
    if (!appliedCode || subtotalPaise <= 0) return;
    let active = true;
    fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: appliedCode,
        subtotalPaise,
        totalQty: Math.max(1, totalQty),
      }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setAppliedCoupon(null);
          setCouponError(data.error || "Coupon removed: cart no longer eligible.");
        } else {
          setAppliedCoupon({
            code: data.couponCode,
            title: data.title || data.couponCode,
            discountPaise: data.discountPaise || 0,
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [appliedCode, subtotalPaise, totalQty]);

  const discountPaise = appliedCoupon?.discountPaise || 0;
  const discountedSubtotalPaise = Math.max(0, subtotalPaise - discountPaise);

  const shippingBreakdown = useMemo(
    () =>
      calculateShippingBreakdown({
        items: items.map((i) => ({
          category: i.category,
          name: i.name,
          pricePaise: i.pricePaise,
          shippingRatesJson: i.shippingRatesJson,
        })),
        city: form.city,
        state: form.state,
        country: form.country,
        categoryRates: config.shippingRates,
      }),
    [items, form.city, form.state, form.country, config.shippingRates]
  );
  const shippingPaise = shippingBreakdown.shippingPaise;
  const totalPaise = discountedSubtotalPaise + shippingPaise;

  // Fallback poller: checks DB and queries Razorpay directly every 3s so UPI/QR/mobile payments confirm automatically
  useEffect(() => {
    if (!awaitingRzpOrder || confirmedOrder) return;
    let active = true;
    const timer = setInterval(async () => {
      try {
        const res = await fetch("/api/checkout/check-payment", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: awaitingRzpOrder.orderId }),
        });
        if (!res.ok) return;
        const d = await res.json();
        if (active && d?.confirmed && d?.order) {
          setAwaitingRzpOrder(null);
          setConfirmedOrder(d.order);
          clearCart();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      } catch {
        // ignore transient poll errors
      }
    }, 3000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [awaitingRzpOrder, confirmedOrder, clearCart]);

  function handleSelectSavedAddress(addr: SavedAddress) {
    setSelectedAddressId(addr.id);
    setAddingNewAddress(false);
    setForm((prev) => ({
      ...prev,
      customerName: addr.recipientName,
      customerPhone: addr.phone,
      shippingAddress: addr.shippingAddress,
      city: addr.city,
      country: addr.country || "India",
      state: addr.state,
      pincode: addr.pincode,
    }));
  }

  async function handleSaveNewAddress() {
    setError(null);
    setSavingAddress(true);
    try {
      const res = await fetch("/api/auth/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientName: form.customerName,
          phone: form.customerPhone,
          shippingAddress: form.shippingAddress,
          city: form.city,
          country: form.country,
          state: form.state,
          pincode: form.pincode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save address.");
        return;
      }
      setSavedAddresses(data.addresses || []);
      if (data.address?.id) {
        setSelectedAddressId(data.address.id);
      }
      setAddingNewAddress(false);
    } catch {
      setError("Network error while saving address.");
    } finally {
      setSavingAddress(false);
    }
  }

  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          couponCode: appliedCoupon?.code || "",
          idempotencyKey,
          items: items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
            includePant: Boolean(i.includePant),
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to initiate checkout.");
        return;
      }

      if (data.mode === "SIMULATED_TEST") {
        setPendingOrder({
          id: data.order.id,
          orderNumber: data.order.orderNumber,
          totalPaise: data.order.totalPaise,
        });
      } else if (data.mode === "RAZORPAY" && data.razorpayKeyId) {
        // Dynamically load Razorpay Checkout SDK
        const scriptLoaded = await new Promise<boolean>((resolve) => {
          if (typeof window !== "undefined" && (window as unknown as { Razorpay?: unknown }).Razorpay) {
            resolve(true);
            return;
          }
          const script = document.createElement("script");
          script.src = "https://checkout.razorpay.com/v1/checkout.js";
          script.onload = () => resolve(true);
          script.onerror = () => resolve(false);
          document.body.appendChild(script);
        });

        if (!scriptLoaded) {
          setError("Could not load Razorpay checkout. Please try again.");
          return;
        }

        const RazorpayCtor = (window as unknown as {
          Razorpay: new (opts: Record<string, unknown>) => { open: () => void };
        }).Razorpay;

        const rzp = new RazorpayCtor({
          key: data.razorpayKeyId,
          amount: data.order.totalPaise,
          currency: "INR",
          name: config.storeName,
          description: `Order #${data.order.orderNumber}`,
          order_id: data.order.razorpayOrderId,
          prefill: {
            name: form.customerName,
            email: form.customerEmail,
            contact: form.customerPhone,
          },
          theme: {
            color: config.primaryColor,
          },
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            setVerifyingPayment(true);
            setError(null);
            try {
              const verifyRes = await fetch("/api/checkout/verify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  orderId: data.order.id,
                  ...response,
                }),
              });
              const verifyData = await verifyRes.json();
              if (verifyRes.ok && verifyData.order) {
                setAwaitingRzpOrder(null);
                setConfirmedOrder(verifyData.order);
                clearCart();
                window.scrollTo({ top: 0, behavior: "smooth" });
              } else {
                setError(
                  verifyData.error ||
                    "Payment received, but verification is pending. Check Track Order or My Previous Orders."
                );
              }
            } catch {
              setError(
                "Network error while confirming payment. Please check Track Order with your Order ID."
              );
            } finally {
              setVerifyingPayment(false);
            }
          },
          modal: {
            ondismiss: () => {
              setLoading(false);
            },
          },
        });
        setAwaitingRzpOrder({
          orderId: data.order.id,
          orderNumber: data.order.orderNumber,
          contact: form.customerPhone || form.customerEmail,
        });
        rzp.open();
      } else {
        setError("Payment gateway configuration is incomplete.");
      }
    } catch {
      setError("Network error while creating order.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCompleteSimulatedPayment() {
    if (!pendingOrder) return;
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/checkout/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: pendingOrder.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Payment verification failed.");
        return;
      }
      setConfirmedOrder(data.order);
      clearCart();
    } catch {
      setError("Network error during payment confirmation.");
    } finally {
      setLoading(false);
    }
  }

  if (confirmedOrder) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <Navbar />
        <main className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8">
            <div className="flex items-center gap-3 text-[var(--status-success)]">
              <CheckCircle2 className="h-7 w-7" />
              <div>
                <p className="font-mono text-xs uppercase tracking-wider">
                  Payment Verified · Order Confirmed
                </p>
                <h1 className="font-serif text-3xl font-semibold text-[var(--text-primary)]">
                  Thank you, {confirmedOrder.customerName}
                </h1>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-5 py-4 text-xs">
              <div>
                <p className="text-[var(--text-secondary)]">Unique Order ID</p>
                <p className="font-mono text-sm font-semibold text-[var(--text-primary)]">
                  {confirmedOrder.orderNumber}
                </p>
              </div>
              <div>
                <p className="text-[var(--text-secondary)]">Payment Reference</p>
                <p className="font-mono text-sm font-medium text-[var(--text-primary)]">
                  {confirmedOrder.razorpayPaymentId}
                </p>
              </div>
              <div>
                <p className="text-[var(--text-secondary)]">Total Paid</p>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  {formatINR(confirmedOrder.totalPaise)}
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-start gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-xs leading-relaxed text-[var(--text-secondary)]">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
              <div>
                <p className="font-medium text-[var(--text-primary)]">
                  Order Confirmation Email Sent
                </p>
                <p className="mt-0.5">
                  A complete receipt has been sent to{" "}
                  <span className="font-medium text-[var(--text-primary)]">
                    {confirmedOrder.customerEmail}
                  </span>
                  . You can check live order updates anytime on{" "}
                  <Link
                    href="/track"
                    className="font-medium text-[var(--accent-primary)] underline underline-offset-4"
                  >
                    Track Your Order
                  </Link>{" "}
                  or in your Account &rarr; My Previous Orders.
                </p>
              </div>
            </div>

            <div className="mt-6 border-t border-[var(--border-hairline)] pt-6">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Items Confirmed
              </h2>
              <ul className="mt-3 divide-y divide-[var(--border-hairline)] text-sm">
                {confirmedOrder.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between py-3"
                  >
                    <div>
                      <p className="font-medium text-[var(--text-primary)]">
                        {item.productName}
                      </p>
                      <p className="font-mono text-xs text-[var(--text-secondary)]">
                        {item.itemCode} &times; {item.quantity}
                      </p>
                    </div>
                    <span className="font-semibold">
                      {formatINR(item.lineTotalPaise)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 flex flex-wrap gap-3 border-t border-[var(--border-hairline)] pt-6 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="anvi-interactive inline-flex items-center gap-2 rounded-full bg-[var(--accent-primary)] px-6 py-3 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print / Save GST Invoice</span>
              </button>
              <Link
                href="/orders"
                className="anvi-interactive rounded-full bg-[var(--bg-dark)] px-6 py-3 text-xs font-medium text-[var(--text-on-dark)] hover:bg-[var(--accent-primary)]"
              >
                View My Orders
              </Link>
              <Link
                href="/track"
                className="anvi-interactive rounded-full border border-[var(--border-strong)] px-6 py-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                Track Order
              </Link>
              <Link
                href="/"
                className="anvi-interactive rounded-full border border-[var(--border-strong)] px-6 py-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                Continue Shopping
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Navbar />
      <CartDrawer />
      <CustomerAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        user={user}
        onAuthChange={(loggedInUser) => {
          setUser(loggedInUser);
          if (loggedInUser) {
            setForm((prev) => ({
              ...prev,
              customerName: loggedInUser.name,
              customerEmail: loggedInUser.email,
              customerPhone: loggedInUser.phone,
            }));
            setAuthModalOpen(false);
          }
        }}
      />

      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <Link
          href="/"
          className="anvi-interactive inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Store</span>
        </Link>

        <h1 className="mt-4 font-serif text-3xl font-semibold text-[var(--text-primary)]">
          Secure Checkout
        </h1>

        {items.length === 0 && !pendingOrder ? (
          <div className="mt-8 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center">
            <p className="text-sm text-[var(--text-secondary)]">
              Your shopping bag is empty. Add items from the catalog first.
            </p>
            <Link
              href="/"
              className="anvi-interactive mt-5 inline-block rounded-full bg-[var(--bg-dark)] px-6 py-2.5 text-xs font-medium text-[var(--text-on-dark)] hover:bg-[var(--accent-primary)]"
            >
              Browse Catalog
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Shipping Form or Payment Verification */}
            <div className="lg:col-span-7">
              {verifyingPayment && (
                <div className="mb-5 rounded-xl border border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/10 px-4 py-3 text-xs font-medium text-[var(--accent-primary)]">
                  Payment received — confirming your order and sending your email
                  receipt...
                </div>
              )}

              {error && (
                <div className="mb-5 rounded-xl border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 px-4 py-3 text-xs font-medium text-[var(--status-danger)]">
                  {error}
                </div>
              )}

              {!user ? (
                <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 text-center sm:p-8">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent-primary)]/10 text-[var(--accent-primary)]">
                    <Lock className="h-5 w-5" />
                  </div>
                  <h2 className="mt-4 font-serif text-2xl font-semibold text-[var(--text-primary)]">
                    Sign In to Proceed to Payment
                  </h2>
                  <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
                    Please login or create your {config.storeName} account first.
                    Your name, phone number, and email will automatically fill
                    in, and your order will be saved to your account.
                  </p>
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="anvi-interactive mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[var(--accent-primary)] px-7 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[var(--accent-primary-hover)]"
                  >
                    <span>Login / Create Account</span>
                  </button>
                </div>
              ) : pendingOrder ? (
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-primary)]">
                    <ShieldCheck className="h-4 w-4" />
                    <span>Order Created · Awaiting Payment Verification</span>
                  </div>
                  <p className="mt-2 font-mono text-sm text-[var(--text-primary)]">
                    Order ID: {pendingOrder.orderNumber}
                  </p>
                  <p className="mt-2 text-sm text-[var(--text-secondary)]">
                    Running in local Test Mode (no live Razorpay keys set). Click
                    below to simulate a verified payment webhook—this atomically
                    updates stock and dispatches both Customer and Owner emails.
                  </p>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleCompleteSimulatedPayment}
                    className="anvi-interactive mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-primary)] px-6 text-sm font-medium text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
                  >
                    <Lock className="h-4 w-4" />
                    <span>
                      {loading
                        ? "Verifying Payment & Sending Emails..."
                        : `Pay ${formatINR(pendingOrder.totalPaise)} (Verified Test)`}
                    </span>
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleCreateOrder}
                  className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
                >
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">
                    Delivery &amp; Receipt Details
                  </h2>
                  {awaitingRzpOrder && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--bg-subtle)] p-3.5 text-xs">
                      <div>
                        <p className="font-semibold text-[var(--accent-primary)]">
                          Payment initiated for #{awaitingRzpOrder.orderNumber}
                        </p>
                        <p className="mt-0.5 text-[var(--text-secondary)]">
                          Already completed UPI/QR payment? Click confirm to verify immediately.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={verifyingPayment}
                        onClick={async () => {
                          setVerifyingPayment(true);
                          setError(null);
                          try {
                            const r = await fetch("/api/checkout/check-payment", {
                              method: "POST",
                              credentials: "include",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ orderId: awaitingRzpOrder.orderId }),
                            });
                            const d = await r.json();
                            if (r.ok && d?.confirmed && d?.order) {
                              setAwaitingRzpOrder(null);
                              setConfirmedOrder(d.order);
                              clearCart();
                              window.scrollTo({ top: 0, behavior: "smooth" });
                            } else {
                              setError(
                                "Payment not yet captured by Razorpay. Please complete payment or wait a few seconds."
                              );
                            }
                          } catch {
                            setError("Unable to reach payment server right now.");
                          } finally {
                            setVerifyingPayment(false);
                          }
                        }}
                        className="rounded-full bg-[var(--accent-primary)] px-4 py-1.5 text-[11px] font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
                      >
                        {verifyingPayment ? "Checking..." : "I Have Paid — Confirm Order"}
                      </button>
                    </div>
                  )}
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Your unique Order ID and GST receipt will be sent to this email.
                  </p>

                  {savedAddresses.length > 0 && (
                    <div className="mt-4 space-y-2.5">
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        Saved Delivery Addresses (Select one for delivery)
                      </p>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {savedAddresses.map((addr) => {
                          const isSelected =
                            !addingNewAddress && selectedAddressId === addr.id;
                          return (
                            <label
                              key={addr.id}
                              onClick={() => handleSelectSavedAddress(addr)}
                              className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-xs transition-colors ${
                                isSelected
                                  ? "border-[var(--accent-primary)] bg-[var(--bg-subtle)]"
                                  : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]"
                              }`}
                            >
                              <input
                                type="radio"
                                name="selectedDeliveryAddress"
                                checked={isSelected}
                                onChange={() => handleSelectSavedAddress(addr)}
                                className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent-primary)]"
                              />
                              <div className="min-w-0">
                                <p className="font-semibold text-[var(--text-primary)]">
                                  {addr.recipientName} &middot;{" "}
                                  <span className="font-mono">{addr.phone}</span>
                                </p>
                                <p className="mt-0.5 text-[var(--text-secondary)]">
                                  {addr.shippingAddress}, {addr.city},{" "}
                                  {addr.state} - {addr.pincode}
                                </p>
                              </div>
                            </label>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setAddingNewAddress(true);
                          setSelectedAddressId(null);
                          setForm((prev) => ({
                            ...prev,
                            shippingAddress: "",
                            city: "",
                            state: "",
                            pincode: "",
                          }));
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-primary)] px-3.5 py-1.5 text-[11px] font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-white"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add Another Address &amp; Phone Number</span>
                      </button>
                    </div>
                  )}

                  <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]">
                        Full Name
                      </label>
                      <input
                        required
                        type="text"
                        value={form.customerName}
                        onChange={(e) =>
                          setForm({ ...form, customerName: e.target.value })
                        }
                        placeholder="Aarav Sharma"
                        className="h-11 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]">
                        Email Address
                      </label>
                      <input
                        required
                        type="email"
                        value={form.customerEmail}
                        onChange={(e) =>
                          setForm({ ...form, customerEmail: e.target.value })
                        }
                        placeholder="aarav@example.in"
                        className="h-11 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]">
                        10-Digit Mobile
                      </label>
                      <input
                        required
                        type="tel"
                        inputMode="numeric"
                        pattern="\d{10}"
                        maxLength={10}
                        value={form.customerPhone}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            customerPhone: e.target.value
                              .replace(/\D/g, "")
                              .slice(0, 10),
                          })
                        }
                        placeholder="9876543210"
                        className="h-11 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 font-mono text-sm"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]">
                        Street Address
                      </label>
                      <input
                        required
                        type="text"
                        value={form.shippingAddress}
                        onChange={(e) =>
                          setForm({ ...form, shippingAddress: e.target.value })
                        }
                        placeholder="42 Indiranagar 100ft Road"
                        className="h-11 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]">
                        Country
                      </label>
                      <select
                        required
                        value={form.country}
                        onChange={(e) => {
                          const nextCountry = e.target.value;
                          const nextStates = getStatesForCountry(nextCountry);
                          setForm({
                            ...form,
                            country: nextCountry,
                            state: nextStates[0] || "",
                          });
                        }}
                        className="h-11 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
                      >
                        {COUNTRIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]">
                        State / Region
                      </label>
                      <select
                        required
                        value={form.state}
                        onChange={(e) =>
                          setForm({ ...form, state: e.target.value })
                        }
                        className="h-11 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
                      >
                        {getStatesForCountry(form.country).map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]">
                        City
                      </label>
                      <input
                        required
                        type="text"
                        value={form.city}
                        onChange={(e) =>
                          setForm({ ...form, city: e.target.value })
                        }
                        placeholder="Hyderabad"
                        className="h-11 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]">
                        {form.country === "India" ? "PIN Code" : "Postal / ZIP Code"}
                      </label>
                      <input
                        required
                        type="text"
                        pattern={form.country === "India" ? "\\d{6}" : undefined}
                        value={form.pincode}
                        onChange={(e) =>
                          setForm({ ...form, pincode: e.target.value })
                        }
                        placeholder={form.country === "India" ? "500084" : "Postal code"}
                        className="h-11 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 font-mono text-sm"
                      />
                    </div>

                    {addingNewAddress && (
                      <div className="sm:col-span-2 flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={savingAddress}
                          onClick={handleSaveNewAddress}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-primary)] bg-[var(--bg-subtle)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-white disabled:opacity-50"
                        >
                          <MapPin className="h-3.5 w-3.5" />
                          <span>
                            {savingAddress
                              ? "Saving Address..."
                              : "Save Address to My Account"}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="anvi-interactive mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--bg-dark)] px-6 text-sm font-medium text-[var(--text-on-dark)] hover:bg-[var(--accent-primary)] disabled:opacity-50"
                  >
                    <Lock className="h-4 w-4" />
                    <span>
                      {loading
                        ? "Calculating Server Total..."
                        : `Continue to Payment — ${formatINR(totalPaise)}`}
                    </span>
                  </button>
                </form>
              )}
            </div>

            {/* Order Summary */}
            <aside className="lg:col-span-5">
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Order Summary
                </h2>
                <ul className="mt-4 divide-y divide-[var(--border-hairline)]">
                  {items.map((item) => (
                    <li
                      key={item.productId}
                      className="flex items-center justify-between gap-3 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[var(--text-primary)]">
                          {item.name}
                        </p>
                        <p className="font-mono text-xs text-[var(--text-secondary)]">
                          {item.itemCode} &times; {item.quantity}
                        </p>
                      </div>
                      <span className="shrink-0 font-semibold">
                        {formatINR(item.pricePaise * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>

                {/* Coupons & Offers */}
                <div className="mt-4 border-t border-[var(--border-hairline)] pt-4">
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <Tag className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    <span>Apply Coupon Code</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) =>
                        setCouponInput(e.target.value.toUpperCase())
                      }
                      placeholder="e.g. FIRST10"
                      className="h-9 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono text-xs uppercase"
                    />
                    {appliedCoupon ? (
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedCoupon(null);
                          setCouponInput("");
                          setCouponError(null);
                        }}
                        className="inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--border-strong)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--status-danger)]"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Remove</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={applyingCoupon || !couponInput.trim()}
                        onClick={() => handleApplyCoupon()}
                        className="h-9 rounded-lg bg-[var(--accent-primary)] px-4 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
                      >
                        {applyingCoupon ? "..." : "Apply"}
                      </button>
                    )}
                  </div>

                  {couponError && (
                    <p className="mt-1.5 text-[11px] font-medium text-[var(--status-danger)]">
                      {couponError}
                    </p>
                  )}
                  {appliedCoupon && (
                    <p className="mt-1.5 text-[11px] font-medium text-[var(--status-success)]">
                      Applied <strong>{appliedCoupon.code}</strong> — saving{" "}
                      {formatINR(appliedCoupon.discountPaise)}!
                    </p>
                  )}

                  {availableCoupons.length > 0 && !appliedCoupon && (
                    <div className="mt-2.5 space-y-1.5">
                      <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                        Available Offers:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {availableCoupons
                          .filter((c) => {
                            if (
                              completedOrderCount !== null &&
                              c.ruleType === "FIRST_ORDER" &&
                              completedOrderCount !== 0
                            ) {
                              return false;
                            }
                            if (
                              completedOrderCount !== null &&
                              c.ruleType === "SECOND_ORDER" &&
                              completedOrderCount !== 1
                            ) {
                              return false;
                            }
                            return true;
                          })
                          .slice(0, 4)
                          .map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => handleApplyCoupon(c.code)}
                              className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-[var(--accent-primary)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-white"
                            >
                              <span className="font-mono font-semibold">
                                {c.code}
                              </span>
                              <span>
                                ·{" "}
                                {c.discountType === "PERCENT"
                                  ? `${c.discountValue}% OFF`
                                  : `${formatINR(c.discountValue)} OFF`}
                              </span>
                              {c.expiresAt && (
                                <span className="text-[10px] opacity-80">
                                  · till{" "}
                                  {new Date(c.expiresAt).toLocaleDateString(
                                    "en-IN",
                                    { day: "numeric", month: "short" }
                                  )}
                                </span>
                              )}
                            </button>
                          ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-4 space-y-2 border-t border-[var(--border-hairline)] pt-4 text-sm">
                  <div className="flex justify-between text-[var(--text-secondary)]">
                    <span>Subtotal (incl. GST)</span>
                    <span>{formatINR(subtotalPaise)}</span>
                  </div>
                  {discountPaise > 0 && appliedCoupon && (
                    <div className="flex justify-between font-medium text-[var(--status-success)]">
                      <span>Coupon ({appliedCoupon.code})</span>
                      <span>-{formatINR(discountPaise)}</span>
                    </div>
                  )}
                  <div className="flex items-start justify-between gap-2 text-[var(--text-secondary)]">
                    <div>
                      <span>Shipping</span>
                      {shippingBreakdown.ruleSummary && (
                        <p className="text-[11px] text-[var(--accent-primary)]">
                          {shippingBreakdown.ruleSummary}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0">
                      {shippingPaise === 0 ? "FREE" : formatINR(shippingPaise)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[var(--border-hairline)] pt-3 text-base font-semibold text-[var(--text-primary)]">
                    <span>Total Payable</span>
                    <span>{formatINR(totalPaise)}</span>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
