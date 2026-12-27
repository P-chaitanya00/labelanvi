"use client";

import React, { useState } from "react";
import { CheckCircle2, Package, Search, Truck } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { CartDrawer } from "@/components/CartDrawer";
import { BackButton } from "@/components/BackButton";
import { formatINR } from "@/lib/format";
import { buildCourierTrackingUrl } from "@/lib/couriers";

interface TrackedOrder {
  orderNumber: string;
  status: string;
  courierName?: string;
  trackingNumber?: string;
  trackingNote?: string;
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

export default function TrackOrderPage() {
  const [orderNumber, setOrderNumber] = useState("");
  const [contact, setContact] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  async function handleTrack(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setOrder(null);
    setLoading(true);
    try {
      const res = await fetch(
        `/api/orders/track?orderNumber=${encodeURIComponent(
          orderNumber.trim()
        )}&contact=${encodeURIComponent(contact.trim())}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Order not found.");
        return;
      }
      setOrder(data.order);
    } catch {
      setError("Network error while looking up order.");
    } finally {
      setLoading(false);
    }
  }

  const currentIdx = order ? STEPS.indexOf(order.status) : -1;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Navbar />
      <CartDrawer />

      <main className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
        <BackButton label="Back to Collection" />

        <h1 className="mt-4 font-serif text-3xl font-semibold text-[var(--text-primary)] sm:text-4xl">
          Track Your Order
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Enter your unique Order ID (from your confirmation email) and your
          email or mobile number.
        </p>

        <form
          onSubmit={handleTrack}
          className="mt-6 grid grid-cols-1 gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-6 sm:grid-cols-12"
        >
          <div className="sm:col-span-5">
            <label className="mb-1.5 block text-xs font-medium">
              Order ID
            </label>
            <input
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="ANV-2026-123456"
              className="h-11 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3.5 font-mono text-xs"
            />
          </div>
          <div className="sm:col-span-5">
            <label className="mb-1.5 block text-xs font-medium">
              Email or Mobile
            </label>
            <input
              required
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="you@example.in or 9876543210"
              className="h-11 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3.5 text-xs"
            />
          </div>
          <div className="flex items-end sm:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className="anvi-interactive inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-4 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
            >
              <Search className="h-3.5 w-3.5" />
              <span>{loading ? "..." : "Track"}</span>
            </button>
          </div>
        </form>

        {error && (
          <p className="mt-4 rounded-xl border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 px-4 py-3 text-xs font-medium text-[var(--status-danger)]">
            {error}
          </p>
        )}

        {order && (
          <div className="mt-8 rounded-2xl border border-[var(--border-hairline)] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
              <div>
                <p className="font-mono text-sm font-semibold text-[var(--accent-primary)]">
                  {order.orderNumber}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Delivering to {order.city}, {order.state} - {order.pincode}
                </p>
              </div>
              <span className="rounded-full border border-[var(--accent-gold)] bg-[var(--bg-subtle)] px-3.5 py-1 font-mono text-xs font-semibold text-[var(--accent-primary)]">
                {order.status}
              </span>
            </div>

            {order.status === "CANCELLED" ? (
              <div className="my-5 rounded-xl border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 px-4 py-3 text-xs font-medium text-[var(--status-danger)]">
                This order has been cancelled.
              </div>
            ) : (
              <div className="my-6 grid grid-cols-4 gap-2 text-center text-[11px]">
                {STEPS.map((step, idx) => {
                  const done = currentIdx >= idx;
                  return (
                    <div key={step} className="flex flex-col items-center gap-1.5">
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-full border ${
                          done
                            ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
                            : "border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                        }`}
                      >
                        {idx === 0 ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : idx === 1 ? (
                          <Package className="h-4 w-4" />
                        ) : (
                          <Truck className="h-4 w-4" />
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

            {(order.courierName || order.trackingNumber) && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--accent-gold)]/50 bg-[var(--bg-subtle)] px-4 py-3 text-xs">
                <div>
                  <span className="font-semibold text-[var(--accent-primary)]">
                    Delivery Partner:{" "}
                  </span>
                  <span className="font-medium text-[var(--text-primary)]">
                    {order.courierName || "Assigned Courier"}
                  </span>
                  {order.trackingNumber && (
                    <span className="ml-2 font-mono font-semibold text-[var(--text-primary)]">
                      · AWB: {order.trackingNumber}
                    </span>
                  )}
                </div>
                {(() => {
                  const trackUrl = buildCourierTrackingUrl(
                    order.courierName,
                    order.trackingNumber
                  );
                  return trackUrl ? (
                    <a
                      href={trackUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full bg-[var(--accent-primary)] px-4 py-1.5 text-[11px] font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
                    >
                      Track via {order.courierName} &rarr;
                    </a>
                  ) : null;
                })()}
              </div>
            )}

            {order.trackingNote && (
              <div className="mb-4 rounded-xl border border-[var(--accent-gold)]/40 bg-[var(--bg-subtle)] px-4 py-3 text-xs text-[var(--text-primary)]">
                <span className="font-semibold text-[var(--accent-primary)]">
                  Tracking / Courier Update:{" "}
                </span>
                <span>{order.trackingNote}</span>
              </div>
            )}

            <ul className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)] text-sm">
              {order.items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between py-3"
                >
                  <div>
                    <p className="font-medium">{item.productName}</p>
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

            <div className="mt-3 flex justify-between border-t border-[var(--border-hairline)] pt-3 text-sm font-semibold">
              <span>Total Paid</span>
              <span>{formatINR(order.totalPaise)}</span>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
