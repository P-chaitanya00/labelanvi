"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Barcode, Search, X } from "lucide-react";
import { formatINR } from "@/lib/format";
import type { StoreProduct } from "./StorefrontClient";

const QUICK_TERMS = ["ANV-101", "Banarasi", "Kanchi", "Blouses", "Jewellery"];

export function SearchOverlay({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<StoreProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 40);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      const raf = requestAnimationFrame(() => {
        setResults([]);
        setSearched(false);
        setLoading(false);
      });
      return () => cancelAnimationFrame(raf);
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/products?q=${encodeURIComponent(trimmed)}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) {
          setResults(Array.isArray(data?.products) ? data.products : []);
          setSearched(true);
        }
      } catch {
        // ignore transient network errors
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/55"
      role="dialog"
      aria-modal="true"
      aria-label="Search Label Anvi products"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full border-b border-[var(--accent-gold)]/40 bg-[var(--bg-canvas)] shadow-2xl">
        <div className="mx-auto max-w-4xl px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search sarees, blouses, jewellery, or billbook code (e.g. ANV-101)..."
                aria-label="Search products"
                className="h-11 w-full rounded-full border-2 border-[var(--accent-primary)] bg-white pr-10 pl-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-11 items-center gap-1 rounded-full border border-[var(--border-strong)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              <span>Close</span>
            </button>
          </div>

          {!query.trim() && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
                <Barcode className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                Popular:
              </span>
              {QUICK_TERMS.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setQuery(term)}
                  className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                >
                  {term}
                </button>
              ))}
            </div>
          )}

          {query.trim() && (
            <div className="mt-3 max-h-[65vh] overflow-y-auto border-t border-[var(--border-hairline)] pt-3">
              {loading ? (
                <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
                  Searching products...
                </p>
              ) : results.length === 0 && searched ? (
                <div className="py-8 text-center">
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    No products matched &ldquo;{query.trim()}&rdquo;
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Try searching by item code (e.g. ANV-101), fabric, or category.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-hairline)]">
                  {results.slice(0, 12).map((p) => {
                    const discountPct =
                      p.mrpPaise > p.pricePaise
                        ? Math.round(
                            ((p.mrpPaise - p.pricePaise) / p.mrpPaise) * 100
                          )
                        : 0;
                    return (
                      <Link
                        key={p.id}
                        href={`/products/${encodeURIComponent(p.itemCode)}`}
                        onClick={onClose}
                        className="flex items-center gap-3.5 rounded-xl px-2 py-2.5 transition-colors hover:bg-[var(--bg-subtle)]"
                      >
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          className="h-16 w-12 shrink-0 rounded-lg border border-[var(--border-hairline)] object-cover object-top"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[10px] font-semibold text-[var(--accent-primary)]">
                              {p.itemCode}
                            </span>
                            <span className="text-[10px] text-[var(--text-secondary)]">
                              {p.category}
                            </span>
                            {p.isClearance && (
                              <span className="rounded-full bg-[var(--accent-primary)]/10 px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                                Clearance
                              </span>
                            )}
                          </div>
                          <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                            {p.name}
                          </p>
                          <div className="mt-0.5 flex items-baseline gap-2">
                            <span className="text-xs font-semibold text-[var(--text-primary)]">
                              {formatINR(p.pricePaise)}
                            </span>
                            {discountPct > 0 && (
                              <>
                                <span className="text-[11px] text-[var(--text-secondary)] line-through">
                                  {formatINR(p.mrpPaise)}
                                </span>
                                <span className="text-[10px] font-semibold text-[var(--status-success)]">
                                  {discountPct}% OFF
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                        <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
