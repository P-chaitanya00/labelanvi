"use client";

import React, { useState } from "react";
import { CheckCircle2, Ruler, Scissors, Send, X } from "lucide-react";
import { SizeChartModal } from "./SizeChartModal";
import {
  BLOUSE_SIZES,
  EMPTY_MEASUREMENTS,
  MEASUREMENT_FIELDS,
  getMeasurementsForSize,
  type BlouseMeasurements,
  type BlouseSize,
} from "@/config/blouse-size-chart";

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export interface CustomizationTargetProduct {
  itemCode: string;
  name: string;
}

export function CustomizationModal({
  open,
  onClose,
  product,
}: {
  open: boolean;
  onClose: () => void;
  product?: CustomizationTargetProduct | null;
}) {
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [customProductNote, setCustomProductNote] = useState("");
  const [selectedSize, setSelectedSize] = useState<BlouseSize | "CUSTOM">(
    "CUSTOM"
  );
  const [measurements, setMeasurements] =
    useState<BlouseMeasurements>(EMPTY_MEASUREMENTS);
  const [requirements, setRequirements] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [sizeChartOpen, setSizeChartOpen] = useState(false);

  if (!open) return null;

  function handleClose() {
    setError(null);
    setSubmitted(false);
    setRequirements("");
    setCustomProductNote("");
    setSelectedSize("CUSTOM");
    setMeasurements(EMPTY_MEASUREMENTS);
    onClose();
  }

  function handleSelectSize(size: BlouseSize | "CUSTOM") {
    setSelectedSize(size);
    if (size === "CUSTOM") {
      setMeasurements(EMPTY_MEASUREMENTS);
    } else {
      setMeasurements(getMeasurementsForSize(size));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (customerName.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (!/^\d{10}$/.test(phone.trim())) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (email.trim() && !EMAIL_REGEX.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }

    const filledMeasurements = MEASUREMENT_FIELDS.filter(
      (f) => measurements[f.key].trim().length > 0
    ).map((f) => `${f.label}: ${measurements[f.key].trim()} in`);

    const parts: string[] = [];
    if (selectedSize !== "CUSTOM") {
      parts.push(`Preset Size: ${selectedSize}`);
    }
    if (filledMeasurements.length > 0) {
      parts.push(`Measurements — ${filledMeasurements.join(", ")}`);
    }
    if (requirements.trim()) {
      parts.push(`Notes: ${requirements.trim()}`);
    }

    const finalRequirements = parts.join("\n");
    if (finalRequirements.trim().length < 5) {
      setError(
        "Please select a size, enter measurements, or type your customization requirements."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/customizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: customerName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          itemCode: product?.itemCode || "",
          productName: product?.name || customProductNote.trim(),
          requirements: finalRequirements.slice(0, 1500),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to send customization request.");
        return;
      }
      setSubmitted(true);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Customization Request"
      onClick={handleClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--accent-gold)]/50 bg-[var(--bg-canvas)] p-5 text-[var(--text-primary)] shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary)]/10 text-[var(--accent-primary)]">
              <Scissors className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
                Customization Request
              </h2>
              <p className="truncate text-[11px] text-[var(--text-secondary)]">
                {product
                  ? `${product.itemCode} · ${product.name}`
                  : "Share your measurements, stitching, or bespoke design needs"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close customization box"
            className="anvi-interactive inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {submitted ? (
          <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 text-center">
            <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-700" />
            <h3 className="mt-2.5 font-serif text-lg font-semibold text-emerald-950">
              Request Sent!
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-emerald-900">
              Thank you, {customerName}. Our atelier team has received your
              customization requirements and measurements and will reach out on{" "}
              <span className="font-mono font-semibold">{phone}</span>.
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="anvi-interactive mt-4 inline-flex h-9 items-center justify-center rounded-full bg-[var(--bg-dark)] px-6 text-xs font-medium text-white hover:bg-[var(--accent-primary)]"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5 text-xs">
            {error && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </p>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-medium text-[var(--text-primary)]">
                  Your Name *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Enter your full name"
                  className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--text-primary)]">
                  Phone Number (10 digits) *
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="\d{10}"
                  maxLength={10}
                  required
                  value={phone}
                  onChange={(e) =>
                    setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                  }
                  placeholder="9876543210"
                  className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 font-mono text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-medium text-[var(--text-primary)]">
                  Email (Optional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm"
                />
              </div>
              {!product && (
                <div>
                  <label className="mb-1 block font-medium text-[var(--text-primary)]">
                    Product / Style (Optional)
                  </label>
                  <input
                    type="text"
                    value={customProductNote}
                    onChange={(e) => setCustomProductNote(e.target.value)}
                    placeholder="e.g. ANV-101 or Banarasi Saree"
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm"
                  />
                </div>
              )}
            </div>

            {/* Size Preset + Measurements */}
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[var(--text-primary)]">
                  Measurements (inches)
                </span>
                <button
                  type="button"
                  onClick={() => setSizeChartOpen(true)}
                  className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)] underline underline-offset-4 hover:text-[var(--accent-gold)]"
                >
                  <Ruler className="h-3.5 w-3.5" />
                  <span>View Size Chart</span>
                </button>
              </div>

              <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                Tap a standard size to auto-fill measurements, or choose Custom
                to enter your own.
              </p>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => handleSelectSize("CUSTOM")}
                  className={`h-7 rounded-full px-3 text-[11px] font-semibold transition-colors ${
                    selectedSize === "CUSTOM"
                      ? "bg-[var(--bg-dark)] text-white"
                      : "border border-[var(--border-strong)] bg-white text-[var(--text-primary)] hover:border-[var(--accent-gold)]"
                  }`}
                >
                  Custom
                </button>
                {BLOUSE_SIZES.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => handleSelectSize(sz)}
                    className={`h-7 min-w-[2.2rem] rounded-full px-2.5 font-mono text-[11px] font-semibold transition-colors ${
                      selectedSize === sz
                        ? "bg-[var(--accent-primary)] text-white"
                        : "border border-[var(--border-strong)] bg-white text-[var(--text-primary)] hover:border-[var(--accent-gold)]"
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {MEASUREMENT_FIELDS.map((field) => (
                  <div key={field.key}>
                    <label className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]">
                      {field.label}
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={measurements[field.key]}
                      onChange={(e) =>
                        setMeasurements((prev) => ({
                          ...prev,
                          [field.key]: e.target.value,
                        }))
                      }
                      placeholder="in"
                      className="h-9 w-full rounded-lg border border-[var(--border-strong)] bg-white px-2.5 font-mono text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block font-medium text-[var(--text-primary)]">
                Additional Notes / Requirements
              </label>
              <textarea
                rows={2}
                value={requirements}
                onChange={(e) => setRequirements(e.target.value)}
                placeholder="e.g. Front/back neck design, elbow sleeves, fall & pico, kuchulu tassels, or delivery date..."
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="anvi-interactive inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-primary)] text-xs font-semibold tracking-wider text-white uppercase hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{submitting ? "Sending..." : "Send Request"}</span>
            </button>
          </form>
        )}
      </div>
      <SizeChartModal
        open={sizeChartOpen}
        onClose={() => setSizeChartOpen(false)}
      />
    </div>
  );
}
