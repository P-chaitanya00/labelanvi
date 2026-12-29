"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Heart, Plus, Sparkles } from "lucide-react";
import { Navbar } from "./Navbar";
import { CartDrawer } from "./CartDrawer";
import { BackButton } from "./BackButton";
import { CustomizationModal } from "./CustomizationModal";
import { useCart } from "./CartProvider";
import { useWishlist } from "./WishlistProvider";
import { useStoreConfig } from "./StoreConfigProvider";
import { formatINR } from "@/lib/format";
import type { StoreProduct } from "./StorefrontClient";

export function ClearanceClient({
  products,
}: {
  products: StoreProduct[];
}) {
  const config = useStoreConfig();
  const { addItem, toggleItemPant } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const [addedId, setAddedId] = useState<string | null>(null);
  const [pantSelectedMap, setPantSelectedMap] = useState<
    Record<string, boolean>
  >({});
  const [customProduct, setCustomProduct] = useState<{
    itemCode: string;
    name: string;
  } | null>(null);

  function handleQuickAdd(product: StoreProduct) {
    const pantExtraPaise =
      product.category === "Dress materials" &&
      product.pantAvailable &&
      (product.pantPricePaise ?? 0) > 0 &&
      pantSelectedMap[product.id]
        ? product.pantPricePaise || 0
        : 0;

    addItem(
      {
        productId: product.id,
        itemCode: product.itemCode,
        name: pantExtraPaise > 0 ? `${product.name} (+ Pant)` : product.name,
        category: product.category,
        pricePaise: product.pricePaise + pantExtraPaise,
        mrpPaise: product.mrpPaise + pantExtraPaise,
        gstRate: product.gstRate,
        stock: product.stock,
        imageUrl: product.imageUrl,
        includePant: pantExtraPaise > 0,
        basePricePaise: product.pricePaise,
        pantPricePaise: product.pantPricePaise || 0,
        shippingRatesJson: product.shippingRatesJson || "",
      },
      1
    );
    setAddedId(product.id);
    setTimeout(() => setAddedId(null), 1300);
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Navbar />
      <CartDrawer />
      <CustomizationModal
        open={Boolean(customProduct)}
        onClose={() => setCustomProduct(null)}
        product={customProduct}
      />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-10">
        <BackButton label={`Back to ${config.storeName}`} />

        <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-3 py-1 text-[10px] font-semibold tracking-widest text-white uppercase">
              <Sparkles className="h-3 w-3 text-[var(--accent-gold-bright)]" />
              <span>Limited Stock Offers</span>
            </span>
            <h1 className="mt-2 font-serif text-3xl font-semibold text-[var(--text-primary)] sm:text-4xl">
              Clearance Sale
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)] sm:text-sm">
              Handpicked sarees, dress materials, and festive styles at special
              clearance prices.
            </p>
          </div>
          <span className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-1.5 font-mono text-xs font-medium text-[var(--accent-primary)]">
            {products.length} {products.length === 1 ? "Style" : "Styles"}
          </span>
        </div>

        {products.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 py-14 text-center">
            <p className="font-serif text-xl font-semibold text-[var(--text-primary)]">
              No Clearance Sale styles right now
            </p>
            <p className="mt-2 text-xs text-[var(--text-secondary)]">
              Check back soon or browse our full collection for the latest
              arrivals.
            </p>
            <Link
              href="/"
              className="anvi-interactive mt-5 inline-flex items-center rounded-full bg-[var(--accent-primary)] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
            >
              Browse Main Collection
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
            {products.map((product) => {
              const discountPct =
                product.mrpPaise > product.pricePaise
                  ? Math.round(
                      ((product.mrpPaise - product.pricePaise) /
                        product.mrpPaise) *
                        100
                    )
                  : 0;
              const isOut = product.stock <= 0;
              const pantExtra =
                product.category === "Dress materials" &&
                product.pantAvailable &&
                (product.pantPricePaise ?? 0) > 0 &&
                pantSelectedMap[product.id]
                  ? product.pantPricePaise || 0
                  : 0;

              return (
                <div
                  key={product.id}
                  className="anvi-product-card group flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] transition-shadow hover:shadow-md"
                >
                  <div>
                    <Link
                      href={`/products/${encodeURIComponent(product.itemCode)}`}
                      className="relative block overflow-hidden bg-[var(--bg-subtle)]"
                    >
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        loading="lazy"
                        decoding="async"
                        className="anvi-interactive aspect-[3/4] w-full object-cover object-top group-hover:scale-[1.03]"
                      />
                      {discountPct > 0 && (
                        <span className="absolute top-2.5 left-2.5 rounded-full bg-[var(--accent-primary)] px-2.5 py-0.5 text-[10px] font-semibold text-white">
                          {discountPct}% OFF
                        </span>
                      )}
                      {isOut && (
                        <span className="absolute bottom-2.5 left-2.5 rounded-full bg-black/75 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                          Sold Out
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          toggleWishlist({
                            id: product.id,
                            itemCode: product.itemCode,
                            name: product.name,
                            slug: product.slug,
                            category: product.category,
                            mrpPaise: product.mrpPaise,
                            pricePaise: product.pricePaise,
                            gstRate: product.gstRate,
                            stock: product.stock,
                            imageUrl: product.imageUrl,
                            pantAvailable: product.pantAvailable,
                            pantPricePaise: product.pantPricePaise,
                          });
                        }}
                        aria-label={
                          isWishlisted(product.id)
                            ? `Remove ${product.name} from wishlist`
                            : `Add ${product.name} to wishlist`
                        }
                        className="anvi-interactive absolute top-2.5 right-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-white/95 text-[var(--text-primary)] shadow-sm"
                      >
                        <Heart
                          className={`h-4 w-4 ${
                            isWishlisted(product.id)
                              ? "fill-[var(--status-danger)] text-[var(--status-danger)]"
                              : "text-[var(--text-primary)]"
                          }`}
                        />
                      </button>
                    </Link>

                    <div className="p-3 sm:p-4">
                      <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--text-secondary)]">
                        <span className="font-mono font-medium text-[var(--accent-primary)]">
                          {product.itemCode}
                        </span>
                        <span className="truncate">{product.category}</span>
                      </div>

                      <Link
                        href={`/products/${encodeURIComponent(product.itemCode)}`}
                        className="mt-1 block truncate text-xs font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] sm:text-sm"
                      >
                        {product.name}
                      </Link>

                      <div className="mt-1.5 flex flex-wrap items-baseline gap-1.5">
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                          {formatINR(product.pricePaise + pantExtra)}
                        </span>
                        {product.mrpPaise > product.pricePaise && (
                          <span className="text-[11px] text-[var(--text-secondary)] line-through">
                            {formatINR(product.mrpPaise)}
                          </span>
                        )}
                      </div>

                      {product.category === "Dress materials" &&
                        product.pantAvailable &&
                        (product.pantPricePaise ?? 0) > 0 && (
                          <label className="mt-2 flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1 text-[10px] font-medium text-[var(--text-primary)]">
                            <input
                              type="checkbox"
                              checked={Boolean(pantSelectedMap[product.id])}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setPantSelectedMap((prev) => ({
                                  ...prev,
                                  [product.id]: checked,
                                }));
                                toggleItemPant(product.id, checked);
                              }}
                              className="h-3.5 w-3.5 accent-[var(--accent-primary)]"
                            />
                            <span>
                              + Pant ({formatINR(product.pantPricePaise || 0)})
                            </span>
                          </label>
                        )}
                    </div>
                  </div>

                  <div className="space-y-1.5 px-3 pb-3 sm:px-4 sm:pb-4">
                    <button
                      type="button"
                      disabled={isOut}
                      onClick={() => handleQuickAdd(product)}
                      className="anvi-interactive inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-3 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-40"
                    >
                      {addedId === product.id ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Added</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" />
                          <span>{isOut ? "Sold Out" : "Add to Bag"}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
