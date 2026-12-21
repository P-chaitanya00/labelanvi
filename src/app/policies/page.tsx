"use client";

import { Mail, Phone, ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { CartDrawer } from "@/components/CartDrawer";
import { BackButton } from "@/components/BackButton";
import { useStoreConfig } from "@/components/StoreConfigProvider";
import { formatINR } from "@/lib/format";

export default function PoliciesPage() {
  const config = useStoreConfig();

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Navbar />
      <CartDrawer />

      <main className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
        <BackButton label={`Back to ${config.storeName}`} />

        <h1 className="mt-4 font-serif text-3xl font-semibold sm:text-4xl">
          Store Policies &amp; Support
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Official shipping, returns, privacy, and terms of service for{" "}
          {config.storeName}.
        </p>

        <div className="mt-8 space-y-6">
          <section
            id="about"
            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
          >
            <h2 className="font-serif text-xl font-semibold">About Us</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[var(--text-secondary)]">
              {config.aboutUsText}
            </p>
          </section>

          <section
            id="fabric-care"
            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
          >
            <h2 className="font-serif text-xl font-semibold">Fabric Care</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[var(--text-secondary)]">
              {config.fabricCareText}
            </p>
          </section>

          <section
            id="shipping"
            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
          >
            <h2 className="font-serif text-xl font-semibold">
              1. Shipping Policy
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              Orders are processed and dispatched within 1–2 business days after
              payment confirmation. Complimentary pan-India shipping is provided
              on orders above {formatINR(config.freeShippingPaise)}; orders below
              that threshold carry a flat shipping fee of{" "}
              {formatINR(config.standardShippingPaise)}. Delivery typically takes
              3–7 business days depending on destination PIN code.
            </p>
          </section>

          <section
            id="refunds"
            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
          >
            <h2 className="font-serif text-xl font-semibold">
              2. Cancellation, Return &amp; Refund Policy
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              Orders may be cancelled prior to dispatch by contacting us with
              your unique Order ID. Returns or exchanges are accepted within 7
              days of delivery for unused items in original packaging with tags
              intact. Approved refunds are credited back to the original payment
              method within 5–7 business days.
            </p>
          </section>

          <section
            id="privacy"
            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
          >
            <h2 className="font-serif text-xl font-semibold">
              3. Privacy Policy
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              {config.storeName} collects only the customer name, email, mobile
              number, and delivery address required to fulfill your order,
              generate GST receipts, and send shipment updates. Payments are
              processed securely via Razorpay; we never store card or UPI PIN
              details on our servers.
            </p>
          </section>

          <section
            id="terms"
            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
          >
            <h2 className="font-serif text-xl font-semibold">
              4. Terms &amp; Conditions
            </h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[var(--text-secondary)]">
              {config.termsText}
            </p>
          </section>

          <section
            id="contact"
            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-6"
          >
            <h2 className="flex items-center gap-2 font-serif text-xl font-semibold">
              <ShieldCheck className="h-5 w-5 text-[var(--accent-primary)]" />
              <span>5. Contact &amp; Business Details</span>
            </h2>
            <div className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <p>
                <strong className="text-[var(--text-primary)]">Brand:</strong>{" "}
                {config.storeName}
              </p>
              {config.gstin && (
                <p>
                  <strong className="text-[var(--text-primary)]">
                    GSTIN:
                  </strong>{" "}
                  <span className="font-mono">{config.gstin}</span>
                </p>
              )}
              <p className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-[var(--accent-primary)]" />
                <span>{config.ownerEmail}</span>
              </p>
              {config.supportPhone && (
                <p className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-[var(--accent-primary)]" />
                  <span>{config.supportPhone}</span>
                </p>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
