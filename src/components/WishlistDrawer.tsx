"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Heart, ShoppingBag, Trash2, X } from "lucide-react";
import { useWishlist } from "./WishlistProvider";
import { useCart } from "./CartProvider";
import { formatINR } from "@/lib/format";

export function WishlistDrawer() {
  const {
    items,
    isDrawerOpen,
    setDrawerOpen,
    removeFromWishlist,
  } = useWishlist();
  const { addItem } = useCart();

  useEffect(() => {
    if (typeof window === "undefined" || !isDrawerOpen) return;
    window.history.pushState({ anviWishlistDrawer: true }, "");
    const onPop = () => setDrawerOpen(false);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [isDrawerOpen, setDrawerOpen]);

  return (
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
        aria-label="Your Wishlist"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-6 py-4">
          <div className="flex items-center gap-2">
            <Heart className="h-4 w-4 fill-[var(--accent-primary)] text-[var(--accent-primary)]" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Your Wishlist ({items.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close wishlist"
            className="anvi-interactive rounded-full p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <Heart className="h-8 w-8 text-[var(--border-strong)]" />
              <p className="mt-3 text-sm text-[var(--text-secondary)]">
                Your wishlist is empty. Tap the heart icon on any style to save
                it here.
              </p>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="anvi-interactive mt-4 rounded-full border border-[var(--border-strong)] px-5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                Explore Collection
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-hairline)]">
              {items.map((item) => {
                const isOut = item.stock <= 0;
                return (
                  <li key={item.id} className="flex gap-4 py-4">
                    <Link
                      href={`/products/${encodeURIComponent(item.itemCode)}`}
                      onClick={() => setDrawerOpen(false)}
                      className="shrink-0"
                    >
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-22 w-18 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] object-cover object-top"
                      />
                    </Link>
                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                            {item.itemCode}
                          </p>
                          <Link
                            href={`/products/${encodeURIComponent(
                              item.itemCode
                            )}`}
                            onClick={() => setDrawerOpen(false)}
                            className="block truncate text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                          >
                            {item.name}
                          </Link>
                          <div className="mt-0.5 flex items-baseline gap-2">
                            <span className="text-xs font-semibold text-[var(--text-primary)]">
                              {formatINR(item.pricePaise)}
                            </span>
                            {item.mrpPaise > item.pricePaise && (
                              <span className="text-[11px] text-[var(--text-secondary)] line-through">
                                {formatINR(item.mrpPaise)}
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromWishlist(item.id)}
                          aria-label={`Remove ${item.name} from wishlist`}
                          className="text-[var(--text-secondary)] hover:text-[var(--status-danger)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={isOut}
                        onClick={() => {
                          addItem(
                            {
                              productId: item.id,
                              itemCode: item.itemCode,
                              name: item.name,
                              category: item.category,
                              pricePaise: item.pricePaise,
                              mrpPaise: item.mrpPaise,
                              gstRate: item.gstRate,
                              stock: item.stock,
                              imageUrl: item.imageUrl,
                              includePant: false,
                              basePricePaise: item.pricePaise,
                              pantPricePaise: item.pantPricePaise || 0,
                            },
                            1
                          );
                          removeFromWishlist(item.id);
                        }}
                        className="anvi-interactive mt-2 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-3 text-[11px] font-medium text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-40"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" />
                        <span>{isOut ? "Sold Out" : "Move to Bag"}</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
