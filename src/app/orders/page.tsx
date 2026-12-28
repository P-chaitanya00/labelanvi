"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Package,
  RefreshCw,
  ShoppingBag,
  Truck,
  User,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { CartDrawer } from "@/components/CartDrawer";
import { BackButton } from "@/components/BackButton";
import { CustomerAuthModal } from "@/components/CustomerAuthModal";
import { useCustomerAuth } from "@/components/CustomerAuthProvider";
import { formatINR } from "@/lib/format";
import { buildCourierTrackingUrl } from "@/lib/couriers";

interface CustomerOrder {
  id: string;
  orderNumber: string;
  status: string;
  courierName?: string;
  trackingNumber?: string;
  trackingNote?: string;
  paymentMethod: string;
  shippingAddress: string;
  city: string;
  state: string;
  pincode: string;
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

const STEPS = ["PAID", "PACKED", "SHIPPED", "DELIVERED"];

export default function CustomerOrdersPage() {
  const { user, setUser, authLoaded } = useCustomerAuth();
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const loadOrders = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await fetch("/api/auth/orders", {
        cache: "no-store",
        credentials: "include",
      });
      if (res.ok) {
        const d = await res.json();
        setOrders(Array.isArray(d?.orders) ? d.orders : []);
      }
    } catch {
      // ignore transient network errors
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const rafId = requestAnimationFrame(() => setLoading(true));
    fetch("/api/auth/orders", { cache: "no-store", credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && Array.isArray(d?.orders)) {
          setOrders(d.orders);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [user]);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Navbar />
      <CartDrawer />
      <CustomerAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        user={user}
        onAuthChange={(nextUser) => {
          setUser(nextUser);
          if (nextUser) setAuthModalOpen(false);
        }}
      />

      <main className="mx-auto max-w-4xl px-5 py-10 sm:px-8">
        <BackButton label="Back to Collection" />

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-[var(--text-primary)] sm:text-4xl">
              My Orders
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              View your previous orders, live status updates, and courier tracking.
            </p>
          </div>
          {user && (
            <button
              type="button"
              disabled={loading}
              onClick={loadOrders}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>{loading ? "Refreshing..." : "Refresh Status"}</span>
            </button>
          )}
        </div>

        {!authLoaded ? (
          <div className="mt-8 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-secondary)]">
            Checking your session...
          </div>
        ) : !user ? (
          <div className="mt-8 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
            <User className="mx-auto h-10 w-10 text-[var(--accent-primary)]" />
            <h2 className="mt-3 font-serif text-2xl font-semibold">
              Sign in to see your orders
            </h2>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
              Log in with your registered 10-digit mobile number to view all
              previous orders, live packing &amp; shipping status, and courier tracking.
            </p>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="anvi-interactive mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--accent-primary)] px-6 py-3 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
            >
              <User className="h-4 w-4" />
              <span>Login / Sign Up</span>
            </button>
          </div>
        ) : loading && orders.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-secondary)]">
            Loading your orders...
          </div>
        ) : orders.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center">
            <ShoppingBag className="mx-auto h-10 w-10 text-[var(--accent-primary)]" />
            <h2 className="mt-3 font-serif text-2xl font-semibold">
              No orders yet
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Orders placed with your account ({user.phone}) will appear here automatically.
            </p>
            <Link
              href="/#catalog"
              className="anvi-interactive mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--bg-dark)] px-6 py-3 text-xs font-semibold text-white hover:bg-[var(--accent-primary)]"
            >
              <span>Browse Collection</span>
            </Link>
          </div>
        ) : (
          <div className="mt-6 space-y-5">
            {orders.map((ord) => {
              const currentIdx = STEPS.indexOf(ord.status);
              const trackUrl = buildCourierTrackingUrl(
                ord.courierName,
                ord.trackingNumber
              );
              return (
                <article
                  key={ord.id}
                  className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
                    <div>
                      <p className="font-mono text-sm font-semibold text-[var(--accent-primary)]">
                        #{ord.orderNumber}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                        Placed on{" "}
                        {new Date(ord.createdAt).toLocaleString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-semibold text-[var(--text-primary)]">
                        {formatINR(ord.totalPaise)}
                      </span>
                      <span className="rounded-full border border-[var(--accent-gold)] bg-[var(--bg-subtle)] px-3.5 py-1 font-mono text-xs font-semibold text-[var(--accent-primary)]">
                        {ord.status}
                      </span>
                    </div>
                  </div>

                  {ord.status === "CANCELLED" ? (
                    <div className="my-4 rounded-xl border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 px-4 py-2.5 text-xs font-medium text-[var(--status-danger)]">
                      This order has been cancelled.
                    </div>
                  ) : ord.status === "PENDING" ? (
                    <div className="my-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs text-[var(--text-secondary)]">
                      Awaiting payment confirmation.
                    </div>
                  ) : (
                    <div className="my-5 grid grid-cols-4 gap-2 text-center text-[11px]">
                      {STEPS.map((step, idx) => {
                        const done = currentIdx >= idx;
                        return (
                          <div key={step} className="flex flex-col items-center gap-1.5">
                            <div
                              className={`flex h-7 w-7 items-center justify-center rounded-full border ${
                                done
                                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
                                  : "border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                              }`}
                            >
                              {idx === 0 ? (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              ) : idx === 1 ? (
                                <Package className="h-3.5 w-3.5" />
                              ) : (
                                <Truck className="h-3.5 w-3.5" />
                              )}
                            </div>
                            <span
                              className={
                                done
                                  ? "font-semibold text-[var(--accent-primary)]"
                                  : "text-[var(--text-secondary)]"
                              }
                            >
                              {step}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {(ord.courierName || ord.trackingNumber) && (
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--accent-gold)]/50 bg-[var(--bg-subtle)] px-4 py-3 text-xs">
                      <div>
                        <span className="font-semibold text-[var(--accent-primary)]">
                          Delivery Partner:{" "}
                        </span>
                        <span className="font-medium text-[var(--text-primary)]">
                          {ord.courierName || "Assigned Courier"}
                        </span>
                        {ord.trackingNumber && (
                          <span className="ml-2 font-mono font-semibold text-[var(--text-primary)]">
                            &middot; AWB: {ord.trackingNumber}
                          </span>
                        )}
                      </div>
                      {trackUrl && (
                        <a
                          href={trackUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-full bg-[var(--accent-primary)] px-4 py-1.5 text-[11px] font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
                        >
                          Track via {ord.courierName} &rarr;
                        </a>
                      )}
                    </div>
                  )}

                  {ord.trackingNote && (
                    <div className="mb-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 text-xs text-[var(--text-primary)]">
                      <span className="font-semibold text-[var(--accent-primary)]">
                        Update:{" "}
                      </span>
                      <span>{ord.trackingNote}</span>
                    </div>
                  )}

                  <ul className="divide-y divide-[var(--border-hairline)] text-xs">
                    {ord.items.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between py-2.5"
                      >
                        <div>
                          <p className="font-medium text-[var(--text-primary)]">
                            {item.productName}
                          </p>
                          <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                            {item.itemCode} &times; {item.quantity}
                          </p>
                        </div>
                        <span className="font-semibold">
                          {formatINR(item.lineTotalPaise)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <p className="mt-3 border-t border-[var(--border-hairline)] pt-3 text-[11px] text-[var(--text-secondary)]">
                    Delivering to: {ord.shippingAddress}, {ord.city}, {ord.state} -{" "}
                    {ord.pincode}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
