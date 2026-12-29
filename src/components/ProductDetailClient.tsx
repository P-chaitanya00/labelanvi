"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Heart, Minus, Plus, Ruler, Scissors, ShieldCheck, Truck } from "lucide-react";
import { Navbar } from "./Navbar";
import { CartDrawer } from "./CartDrawer";
import { CustomizationModal } from "./CustomizationModal";
import { ProductReviewsSection } from "./ProductReviewsSection";
import { SizeChartModal } from "./SizeChartModal";
import { useCart } from "./CartProvider";
import { useWishlist } from "./WishlistProvider";
import { useStoreConfig } from "./StoreConfigProvider";
import { formatINR } from "@/lib/format";
import { getAllProductImages } from "@/lib/product-images";
import type { StoreProduct } from "./StorefrontClient";

export function ProductDetailClient({ product }: { product: StoreProduct }) {
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [sizeChartOpen, setSizeChartOpen] = useState(false);
  const [includePant, setIncludePant] = useState(false);
  const galleryImages = getAllProductImages(product);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const currentImage = galleryImages[activeImageIdx] || product.imageUrl;
  const { addItem, toggleItemPant } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const config = useStoreConfig();

  const isOut = product.stock <= 0;
  const pantExtraPaise =
    product.category === "Dress materials" &&
    product.pantAvailable &&
    (product.pantPricePaise ?? 0) > 0 &&
    includePant
      ? product.pantPricePaise || 0
      : 0;
  const effectiveUnitPrice = product.pricePaise + pantExtraPaise;
  const savings = Math.max(0, product.mrpPaise - product.pricePaise);

  function handleAdd() {
    addItem(
      {
        productId: product.id,
        itemCode: product.itemCode,
        name: pantExtraPaise > 0 ? `${product.name} (+ Pant)` : product.name,
        category: product.category,
        pricePaise: effectiveUnitPrice,
        mrpPaise: product.mrpPaise + pantExtraPaise,
        gstRate: product.gstRate,
        stock: product.stock,
        imageUrl: product.imageUrl,
        includePant: pantExtraPaise > 0,
        basePricePaise: product.pricePaise,
        pantPricePaise: product.pantPricePaise || 0,
        shippingRatesJson: product.shippingRatesJson || "",
      },
      qty
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Navbar />
      <CartDrawer />
      <CustomizationModal
        open={customOpen}
        onClose={() => setCustomOpen(false)}
        product={{ itemCode: product.itemCode, name: product.name }}
      />
      <SizeChartModal
        open={sizeChartOpen}
        onClose={() => setSizeChartOpen(false)}
      />

      <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6 lg:py-7">
        <button
          type="button"
          onClick={() => {
            if (typeof window !== "undefined" && window.history.length > 1) {
              router.back();
            } else {
              router.push("/");
            }
          }}
          className="anvi-interactive inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Catalog</span>
        </button>

        <div className="mt-4 grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="mx-auto w-full max-w-xs sm:max-w-sm lg:col-span-5 lg:max-w-none">
            <div className="relative overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
              <img
                src={currentImage}
                alt={`${product.name} — view ${activeImageIdx + 1}`}
                className="aspect-[3/4] max-h-[54vh] w-full object-cover object-top lg:max-h-[62vh]"
              />
              {galleryImages.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={() =>
                      setActiveImageIdx((i) =>
                        i === 0 ? galleryImages.length - 1 : i - 1
                      )
                    }
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded-full bg-white/85 p-1.5 text-[var(--text-primary)] shadow-sm backdrop-blur hover:bg-white"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={() =>
                      setActiveImageIdx((i) => (i + 1) % galleryImages.length)
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full bg-white/85 p-1.5 text-[var(--text-primary)] shadow-sm backdrop-blur hover:bg-white"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <span className="absolute bottom-2.5 right-2.5 rounded-full bg-black/60 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                    {activeImageIdx + 1} / {galleryImages.length}
                  </span>
                </>
              )}
            </div>

            {galleryImages.length > 1 && (
              <div className="mt-3 grid grid-cols-4 gap-2">
                {galleryImages.map((imgUrl, idx) => (
                  <button
                    key={`${imgUrl}-${idx}`}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    className={`overflow-hidden rounded-lg border-2 transition-all ${
                      idx === activeImageIdx
                        ? "border-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]"
                        : "border-[var(--border-hairline)] opacity-75 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`${product.name} thumbnail ${idx + 1}`}
                      className="aspect-[3/4] w-full object-cover object-top"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between lg:col-span-7">
            <div>
              <div className="flex items-center gap-3">
                <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 font-mono text-xs font-medium text-[var(--accent-primary)]">
                  CODE: {product.itemCode}
                </span>
                <span className="text-xs text-[var(--text-secondary)]">
                  {product.category}
                </span>
              </div>

              <h1 className="mt-4 font-serif text-3xl font-semibold text-[var(--text-primary)] sm:text-4xl">
                {product.name}
              </h1>

              <div className="mt-5 flex items-baseline gap-3">
                <span className="text-2xl font-semibold text-[var(--text-primary)]">
                  {formatINR(effectiveUnitPrice)}
                </span>
                {pantExtraPaise > 0 && (
                  <span className="text-xs font-medium text-[var(--accent-primary)]">
                    (Dress {formatINR(product.pricePaise)} + Pant{" "}
                    {formatINR(pantExtraPaise)})
                  </span>
                )}
                {savings > 0 && (
                  <>
                    <span className="text-sm text-[var(--text-secondary)] line-through">
                      {formatINR(product.mrpPaise)}
                    </span>
                    <span className="text-xs font-medium text-[var(--status-success)]">
                      Save {formatINR(savings)}
                    </span>
                  </>
                )}
              </div>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Inclusive of {product.gstRate}% GST · Verified billbook pricing
              </p>

              <p className="mt-6 text-sm leading-relaxed text-[var(--text-secondary)]">
                {product.description}
              </p>

              {product.category === "Dress materials" &&
                ((product.pieceType && product.pieceType !== "NA") ||
                  (product.pantAvailable &&
                    (product.pantPricePaise ?? 0) > 0)) && (
                  <div className="mt-4 space-y-3 text-xs">
                    {product.pieceType && product.pieceType !== "NA" && (
                      <div className="flex flex-wrap gap-2.5">
                        <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-[var(--text-secondary)]">
                          Set:{" "}
                          <strong className="font-semibold text-[var(--text-primary)]">
                            {product.pieceType}
                          </strong>
                        </span>
                      </div>
                    )}

                    {product.pantAvailable &&
                      (product.pantPricePaise ?? 0) > 0 && (
                        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-gold)]">
                          <input
                            type="checkbox"
                            checked={includePant}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setIncludePant(checked);
                              toggleItemPant(product.id, checked);
                            }}
                            className="h-4 w-4 shrink-0 accent-[var(--accent-primary)]"
                          />
                          <span>
                            Add Matching Pant (+
                            {formatINR(product.pantPricePaise || 0)})
                          </span>
                        </label>
                      )}
                  </div>
                )}

              {product.category === "Sarees" &&
                ((product.blouseType && product.blouseType !== "NA") ||
                  (product.stitchingType &&
                    product.stitchingType !== "NA")) && (
                  <div className="mt-4 flex flex-wrap gap-2.5 text-xs">
                    {product.blouseType && product.blouseType !== "NA" && (
                      <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-[var(--text-secondary)]">
                        Blouse:{" "}
                        <strong className="font-semibold text-[var(--text-primary)]">
                          {product.blouseType}
                        </strong>
                      </span>
                    )}
                    {product.stitchingType &&
                      product.stitchingType !== "NA" && (
                        <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-[var(--text-secondary)]">
                          Stitching:{" "}
                          <strong className="font-semibold text-[var(--text-primary)]">
                            {product.stitchingType}
                          </strong>
                        </span>
                      )}
                  </div>
                )}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-b border-[var(--border-hairline)] py-4 text-xs">
                <div>
                  <span className="font-medium text-[var(--text-primary)]">
                    Availability:{" "}
                  </span>
                  {isOut ? (
                    <span className="font-medium text-[var(--status-danger)]">
                      Out of stock
                    </span>
                  ) : (
                    <span className="font-medium text-[var(--status-success)]">
                      {product.stock} unit(s) ready to ship
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSizeChartOpen(true)}
                  className="inline-flex items-center gap-1.5 font-medium text-[var(--accent-primary)] underline underline-offset-4 hover:text-[var(--accent-gold)]"
                >
                  <Ruler className="h-3.5 w-3.5" />
                  <span>Blouse Size Chart</span>
                </button>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-4">
                <div className="inline-flex h-12 items-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2">
                  <button
                    type="button"
                    disabled={qty <= 1}
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-8 text-center font-mono text-sm font-medium">
                    {qty}
                  </span>
                  <button
                    type="button"
                    disabled={isOut || qty >= product.stock}
                    onClick={() => setQty((q) => Math.min(product.stock, q + 1))}
                    aria-label="Increase quantity"
                    className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={isOut}
                  onClick={handleAdd}
                  className="anvi-interactive inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[var(--accent-primary)] px-8 text-sm font-medium text-white hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {isOut ? (
                    <span>Currently Sold Out</span>
                  ) : added ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Added to Bag</span>
                    </>
                  ) : (
                    <span>Add to Bag — {formatINR(effectiveUnitPrice * qty)}</span>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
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
                  })
                }
                className="anvi-interactive mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 text-xs font-semibold tracking-wider text-[var(--text-primary)] uppercase hover:border-[var(--accent-primary)]"
              >
                <Heart
                  className={`h-4 w-4 ${
                    isWishlisted(product.id)
                      ? "fill-[var(--status-danger)] text-[var(--status-danger)]"
                      : "text-[var(--accent-primary)]"
                  }`}
                />
                <span>
                  {isWishlisted(product.id)
                    ? "Saved in Wishlist"
                    : "Add to Wishlist"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCustomOpen(true)}
                className="anvi-interactive mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[var(--accent-gold)] bg-[var(--bg-surface)] px-6 text-xs font-semibold tracking-wider text-[var(--accent-primary)] uppercase hover:bg-[var(--accent-primary)] hover:text-white"
              >
                <Scissors className="h-4 w-4" />
                <span>Request Customization for This Style</span>
              </button>
            </div>

            <div className="mt-8 space-y-3 border-t border-[var(--border-hairline)] pt-6 text-xs text-[var(--text-secondary)]">
              <div className="flex items-start gap-2.5">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">
                    Shipping:{" "}
                  </span>
                  <span>{config.shippingDescription}</span>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">
                    Delivery:{" "}
                  </span>
                  <span>{config.deliveryDescription}</span>
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 leading-relaxed">
                <span className="font-semibold text-[var(--text-primary)]">
                  Returns &amp; Exchange:{" "}
                </span>
                <span>{config.returnsDescription}</span>
              </div>
            </div>
          </div>
        </div>

        <ProductReviewsSection productId={product.id} />
      </main>
    </div>
  );
}
