"use client";

import { useEffect, useState } from "react";
import { Ruler, X } from "lucide-react";

const SIZES = ["32", "34", "36", "38", "40", "42", "44"] as const;

const MEASUREMENT_ROWS: { label: string; values: string[] }[] = [
  { label: "Bust", values: ["32", "34", "36", "38", "40", "42", "44"] },
  { label: "Waist", values: ["26", "28", "30", "32", "34", "36", "38"] },
  { label: "Shoulder", values: ["13", "13.5", "14", "14.5", "15", "15.5", "16"] },
  {
    label: "Armhole Round",
    values: ["15", "15.5", "16", "17", "18", "19", "20"],
  },
  {
    label: "Sleeve Round",
    values: ["10", "10.5", "11", "12", "13", "14", "15"],
  },
  {
    label: "Blouse Length",
    values: ["13", "13.5", "14", "14.5", "15", "15.5", "16"],
  },
  {
    label: "Bust Point",
    values: ["8.5", "9", "9.5", "10", "10.5", "11", "11.5"],
  },
  {
    label: "Under Bust",
    values: ["11.5", "12", "12.5", "13", "13.5", "14", "14.5"],
  },
  {
    label: "Sleeve Length",
    values: ["10", "10", "10.5", "11", "11", "11.5", "12"],
  },
];

export function SizeChartModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [selectedSize, setSelectedSize] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !open) return;
    window.history.pushState({ anviSizeChart: true }, "");
    const onPop = () => onClose();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-3 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Label Anvi Standard Blouse Size Chart"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--accent-gold)]/50 bg-[var(--bg-canvas)] text-[var(--text-primary)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Modal Header */}
        <div className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/brand/label-anvi-logo-green.png"
              alt="Label Anvi"
              className="h-8 w-8 shrink-0 object-contain sm:h-9 sm:w-9"
            />
            <div className="min-w-0">
              <h2 className="truncate font-serif text-base font-semibold text-[var(--text-primary)] sm:text-xl">
                Standard Blouse Size Chart
              </h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                All measurements in inches &middot; Tap any size to highlight
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close size chart"
            className="anvi-interactive inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-4 sm:p-6">
          {/* Quick Size Highlight Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
              <Ruler className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
              <span>Size:</span>
            </span>
            {SIZES.map((sz) => {
              const active = selectedSize === sz;
              return (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSelectedSize(active ? null : sz)}
                  className={`h-7 min-w-[2.25rem] rounded-full px-2.5 font-mono text-xs font-semibold transition-colors ${
                    active
                      ? "bg-[var(--accent-primary)] text-white"
                      : "border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent-gold)]"
                  }`}
                >
                  {sz}
                </button>
              );
            })}
          </div>

          {/* Responsive Measurement Table */}
          <div className="overflow-x-auto rounded-xl border border-[var(--border-strong)]">
            <table className="w-full min-w-[520px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="bg-[var(--bg-dark)] text-white">
                  <th className="sticky left-0 z-10 bg-[var(--bg-dark)] px-3.5 py-2.5 font-semibold">
                    Measurement
                  </th>
                  {SIZES.map((sz) => {
                    const active = selectedSize === sz;
                    return (
                      <th
                        key={sz}
                        onClick={() => setSelectedSize(active ? null : sz)}
                        className={`cursor-pointer px-3 py-2.5 text-center font-mono font-semibold transition-colors ${
                          active
                            ? "bg-[var(--accent-gold)] text-[#064424]"
                            : "hover:bg-white/10"
                        }`}
                      >
                        {sz}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {MEASUREMENT_ROWS.map((row) => (
                  <tr key={row.label} className="bg-white">
                    <td className="sticky left-0 z-10 border-r border-[var(--border-hairline)] bg-[#EDF4EF] px-3.5 py-2 font-medium whitespace-nowrap text-[var(--text-primary)]">
                      {row.label}
                    </td>
                    {row.values.map((val, idx) => {
                      const active = selectedSize === SIZES[idx];
                      return (
                        <td
                          key={`${row.label}-${SIZES[idx]}`}
                          className={`px-3 py-2 text-center font-mono transition-colors ${
                            active
                              ? "bg-[#FDF7E7] font-semibold text-[var(--accent-primary)]"
                              : "text-[var(--text-primary)]"
                          }`}
                        >
                          {val}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Standard Neck Measurements & Stitching Allowances */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 text-xs">
              <h3 className="font-semibold text-[var(--text-primary)]">
                Standard Neck Measurements
              </h3>
              <ul className="mt-2 space-y-1 text-[var(--text-secondary)]">
                <li>
                  Front Width:{" "}
                  <span className="font-mono font-medium text-[var(--text-primary)]">
                    3 in
                  </span>
                </li>
                <li>
                  Back Width:{" "}
                  <span className="font-mono font-medium text-[var(--text-primary)]">
                    3 in
                  </span>
                </li>
                <li>
                  Front Depth:{" "}
                  <span className="font-mono font-medium text-[var(--text-primary)]">
                    6–8 in
                  </span>
                </li>
                <li>
                  Back Depth:{" "}
                  <span className="font-mono font-medium text-[var(--text-primary)]">
                    8–10 in
                  </span>
                </li>
              </ul>
            </div>

            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 text-xs">
              <h3 className="font-semibold text-[var(--text-primary)]">
                Stitching Allowances
              </h3>
              <ul className="mt-2 space-y-1 text-[var(--text-secondary)]">
                <li>
                  Side:{" "}
                  <span className="font-mono font-medium text-[var(--text-primary)]">
                    1–1.5 in
                  </span>
                </li>
                <li>
                  Shoulder:{" "}
                  <span className="font-mono font-medium text-[var(--text-primary)]">
                    0.5 in
                  </span>{" "}
                  &middot; Neck:{" "}
                  <span className="font-mono font-medium text-[var(--text-primary)]">
                    0.25 in
                  </span>
                </li>
                <li>
                  Sleeve:{" "}
                  <span className="font-mono font-medium text-[var(--text-primary)]">
                    0.5 in
                  </span>{" "}
                  &middot; Bottom:{" "}
                  <span className="font-mono font-medium text-[var(--text-primary)]">
                    1 in
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
