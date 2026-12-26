"use client";

import { useEffect } from "react";
import Link from "next/link";
import { X, Plus, Minus, Trash2, ArrowRight, ShoppingBag } from "lucide-react";
import { useCart } from "./CartProvider";
import { useStoreConfig } from "./StoreConfigProvider";
import { formatINR } from "@/lib/format";

export function CartDrawer() {
  const {
    items,
    totalCount,
    subtotalPaise,
    isDrawerOpen,
    setDrawerOpen,
    updateQuantity,
    toggleItemPant,
    removeItem,
  } = useCart();
  const config = useStoreConfig();

  useEffect(() => {
    if (typeof window === "undefined" || !isDrawerOpen) return;
    window.history.pushState({ anviCartDrawer: true }, "");
    const onPop = () => setDrawerOpen(false);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [isDrawerOpen, setDrawerOpen]);

  const freeShippingRemaining = Math.max(
    0,
    config.freeShippingPaise - subtotalPaise
  );

  return (
    <>
      {!isDrawerOpen && (
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label={`Open shopping bag with ${totalCount} items`}
          className="anvi-interactive fixed right-4 bottom-4 z-40 inline-flex h-12 items-center gap-2 rounded-full border-2 border-[var(--accent-gold-bright)] bg-[var(--accent-primary)] px-5 text-sm font-semibold text-white shadow-xl hover:bg-[var(--accent-primary-hover)] sm:right-6 sm:bottom-6"
        >
          <ShoppingBag className="h-4 w-4 text-[var(--accent-gold-bright)]" aria-hidden="true" />
          <span>Bag ({totalCount})</span>
        </button>
      )}
      <div
        className={`fixed inset-0 z-50 ${
        isDrawerOpen ? "pointer-events-auto" : "pointer-events-none"
      }`}
      aria-hidden={!isDrawerOpen}
    >
      <div
        onClick={() => setDrawerOpen(false)}
        className={`fixed inset-0 bg-black/40 transition-opacity duration-200 ${
          isDrawerOpen ? "opacity-100" : "opacity-0"
        }`}
      />
      <aside
        className={`fixed top-0 right-0 flex h-full w-full max-w-md flex-col border-l border-[var(--border-hairline)] bg-[var(--bg-canvas)] transition-transform duration-200 ease-out ${
          isDrawerOpen ? "translate-x-0" : "translate-x-full"
        }`}
        aria-label="Shopping Bag"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-6 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-[var(--accent-primary)]" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Your Bag
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close bag"
            className="anvi-interactive rounded-full p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-6 py-2.5 text-xs text-[var(--text-secondary)]">
          {freeShippingRemaining === 0
            ? "Complimentary shipping unlocked on this order."
            : `Add ${formatINR(freeShippingRemaining)} more for complimentary shipping.`}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <p className="text-sm text-[var(--text-secondary)]">
                Your bag is currently empty.
              </p>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="anvi-interactive mt-4 rounded-full border border-[var(--border-strong)] px-5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                Continue Exploring
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-hairline)]">
              {items.map((item) => (
                <li
                  key={item.productId}
                  className="flex gap-4 py-4"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="h-20 w-20 shrink-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] object-cover"
                  />
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                          {item.itemCode}
                        </p>
                        <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                          {item.name}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.productId)}
                        aria-label={`Remove ${item.name}`}
                        className="text-[var(--text-secondary)] hover:text-[var(--status-danger)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.productId, item.quantity - 1)
                          }
                          aria-label="Decrease quantity"
                          className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-2.5 font-mono text-xs font-medium">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.productId, item.quantity + 1)
                          }
                          aria-label="Increase quantity"
                          className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <span className="text-sm font-semibold text-[var(--text-primary)]">
                        {formatINR(item.pricePaise * item.quantity)}
                      </span>
                    </div>
                    {(item.pantPricePaise ?? 0) > 0 && (
                      <label className="mt-2 flex cursor-pointer items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                        <input
                          type="checkbox"
                          checked={Boolean(item.includePant)}
                          onChange={(e) =>
                            toggleItemPant(item.productId, e.target.checked)
                          }
                          className="h-3.5 w-3.5 accent-[var(--accent-primary)]"
                        />
                        <span>
                          Include Matching Pant (+
                          {formatINR(item.pantPricePaise || 0)})
                        </span>
                      </label>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
            <div className="mb-4 flex items-center justify-between text-sm">
              <span className="text-[var(--text-secondary)]">Subtotal</span>
              <span className="text-base font-semibold text-[var(--text-primary)]">
                {formatINR(subtotalPaise)}
              </span>
            </div>
            <Link
              href="/checkout"
              onClick={() => setDrawerOpen(false)}
              className="anvi-interactive flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-primary)] px-6 py-3.5 text-sm font-medium text-white hover:bg-[var(--accent-primary-hover)]"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}
      </aside>
    </div>
    </>
  );
}
