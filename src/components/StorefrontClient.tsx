"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import {
  Search,
  ArrowRight,
  Plus,
  Check,
  Barcode,
  PackageCheck,
  SlidersHorizontal,
  X,
  ShieldCheck,
  Truck,
  Sparkles,
  Eye,
  Heart,
  MapPin,
} from "lucide-react";
import { Navbar } from "./Navbar";
import { CartDrawer } from "./CartDrawer";
import { SplashIntro } from "./SplashIntro";
import { OfferPopup } from "./OfferPopup";
import {
  CustomizationModal,
  type CustomizationTargetProduct,
} from "./CustomizationModal";
import { SizeChartModal } from "./SizeChartModal";
import { useCart } from "./CartProvider";
import { useWishlist } from "./WishlistProvider";
import { useStoreConfig } from "./StoreConfigProvider";
import { formatINR } from "@/lib/format";
import {
  getSubCategoriesForCategory,
  detectSubCategory,
} from "@/config/saree-subcategories";

export interface StoreProduct {
  id: string;
  itemCode: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  subCategory?: string;
  blouseType?: string;
  stitchingType?: string;
  pieceType?: string;
  pantAvailable?: boolean;
  pantPricePaise?: number;
  mrpPaise: number;
  pricePaise: number;
  gstRate: number;
  stock: number;
  imageUrl: string;
  extraImagesJson?: string | null;
  shippingRatesJson?: string;
  showInCatalog?: boolean;
  isClearance?: boolean;
}

type PriceFilter = "ALL" | "UNDER_3000" | "3000_5000" | "ABOVE_5000";
type SortOption = "FEATURED" | "PRICE_ASC" | "PRICE_DESC" | "DISCOUNT_DESC";

declare global {
  interface Window {
    __anviStorefrontVisited?: boolean;
  }
}

const STATE_KEY = "anvi_storefront_state_v1";

export function StorefrontClient({
  initialProducts,
}: {
  initialProducts: StoreProduct[];
}) {
  const [products, setProducts] = useState<StoreProduct[]>(initialProducts);
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [activeSubCategory, setActiveSubCategory] = useState("All");
  const [priceFilter, setPriceFilter] = useState<PriceFilter>("ALL");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("FEATURED");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [exactMatchNotice, setExactMatchNotice] = useState<string | null>(null);
  const { isWishlisted, toggleWishlist } = useWishlist();
  const [addedId, setAddedId] = useState<string | null>(null);
  const [quickViewProduct, setQuickViewProduct] = useState<StoreProduct | null>(
    null
  );
  const [customProduct, setCustomProduct] =
    useState<CustomizationTargetProduct | null>(null);
  const [sizeChartOpen, setSizeChartOpen] = useState(false);
  const [pantSelectedMap, setPantSelectedMap] = useState<
    Record<string, boolean>
  >({});

  const searchInputRef = useRef<HTMLInputElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const restoredRef = useRef(false);
  const { addItem, toggleItemPant } = useCart();
  const config = useStoreConfig();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const catParam = params.get("category");
    const subParam = params.get("sub");
    if (catParam) {
      window.__anviStorefrontVisited = true;
      const id = requestAnimationFrame(() => {
        setActiveCategory(catParam);
        setActiveSubCategory(subParam || "All");
        setTimeout(() => {
          document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
        }, 150);
      });
      return () => cancelAnimationFrame(id);
    }

    if (window.__anviStorefrontVisited && !restoredRef.current) {
      restoredRef.current = true;
      const id = requestAnimationFrame(() => {
        try {
          const raw = sessionStorage.getItem(STATE_KEY);
          if (raw) {
            const saved = JSON.parse(raw);
            if (typeof saved.query === "string") setQuery(saved.query);
            if (typeof saved.activeCategory === "string") {
              setActiveCategory(saved.activeCategory);
            }
            if (typeof saved.activeSubCategory === "string") {
              setActiveSubCategory(saved.activeSubCategory);
            }
            if (saved.priceFilter) setPriceFilter(saved.priceFilter);
            if (typeof saved.inStockOnly === "boolean") {
              setInStockOnly(saved.inStockOnly);
            }
            if (saved.sortBy) setSortBy(saved.sortBy);
            if (saved.exactMatchNotice) {
              setExactMatchNotice(saved.exactMatchNotice);
            }
            if (Array.isArray(saved.searchedProducts) && saved.query) {
              setProducts(saved.searchedProducts);
            }
            if (typeof saved.scrollY === "number" && saved.scrollY > 0) {
              setTimeout(() => {
                window.scrollTo({ top: saved.scrollY, behavior: "auto" });
              }, 40);
            }
          }
        } catch {
          // ignore storage errors
        }
      });
      return () => cancelAnimationFrame(id);
    }

    window.__anviStorefrontVisited = true;
  }, []);

  // Persist storefront filters, search & scroll position for Back navigation
  useEffect(() => {
    if (typeof window === "undefined") return;
    const saveState = () => {
      try {
        sessionStorage.setItem(
          STATE_KEY,
          JSON.stringify({
            query,
            activeCategory,
            activeSubCategory,
            priceFilter,
            inStockOnly,
            sortBy,
            exactMatchNotice,
            searchedProducts: query.trim() ? products : null,
            scrollY: window.scrollY,
          })
        );
      } catch {
        // ignore quota errors
      }
    };

    saveState();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onScroll = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(saveState, 400);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (timer) clearTimeout(timer);
    };
  }, [query, activeCategory, activeSubCategory, priceFilter, inStockOnly, sortBy, exactMatchNotice, products]);

  // Close open modals cleanly on browser Back button
  useEffect(() => {
    if (typeof window === "undefined") return;
    const anyModalOpen = Boolean(
      quickViewProduct || customProduct || mobileFiltersOpen
    );
    if (!anyModalOpen) return;

    window.history.pushState({ anviOverlay: true }, "");
    const onPopState = () => {
      setQuickViewProduct(null);
      setCustomProduct(null);
      setMobileFiltersOpen(false);
    };
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
    };
  }, [quickViewProduct, customProduct, mobileFiltersOpen]);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        restoredRef.current)
    ) {
      return;
    }
    const ctx = gsap.context(() => {
      gsap.from(".hero-reveal", {
        y: 8,
        opacity: 0,
        duration: 0.35,
        stagger: 0.04,
        ease: "power2.out",
      });
    }, heroRef);
    return () => ctx.revert();
  }, []);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(initialProducts.map((p) => p.category)));
    return ["All", ...unique];
  }, [initialProducts]);

  async function handleSearch(e?: React.FormEvent, overrideQuery?: string) {
    if (e) e.preventDefault();
    const term = (overrideQuery ?? query).trim();
    if (!term) {
      setProducts(initialProducts);
      setExactMatchNotice(null);
      return;
    }

    setSearching(true);
    try {
      const looksLikeCode = /^[A-Za-z0-9-]+$/.test(term) && term.length <= 24;
      const endpoint = looksLikeCode
        ? `/api/products?code=${encodeURIComponent(term)}`
        : `/api/products?q=${encodeURIComponent(term)}`;
      const res = await fetch(endpoint);
      const data = (await res.json()) as {
        products: StoreProduct[];
        exactMatch: boolean;
      };
      setProducts(data.products || []);
      setActiveCategory("All");
      if (data.exactMatch && data.products[0]) {
        setExactMatchNotice(
          `Direct billbook match for code ${data.products[0].itemCode}`
        );
      } else {
        setExactMatchNotice(null);
      }
    } finally {
      setSearching(false);
    }
  }

  function clearAllFilters() {
    setQuery("");
    setActiveCategory("All");
    setActiveSubCategory("All");
    setPriceFilter("ALL");
    setInStockOnly(false);
    setSortBy("FEATURED");
    setExactMatchNotice(null);
    setProducts(initialProducts);
  }

  const displayedProducts = useMemo(() => {
    let list = [...products];

    if (activeCategory !== "All") {
      list = list.filter((p) => p.category === activeCategory);
      if (
        getSubCategoriesForCategory(activeCategory).length > 0 &&
        activeSubCategory !== "All"
      ) {
        list = list.filter((p) => {
          const resolvedSub =
            p.subCategory && p.subCategory.trim().length > 0
              ? p.subCategory
              : detectSubCategory(p.category, p.name, p.description);
          return resolvedSub.toLowerCase() === activeSubCategory.toLowerCase();
        });
      }
    }
    if (inStockOnly) {
      list = list.filter((p) => p.stock > 0);
    }
    if (priceFilter === "UNDER_3000") {
      list = list.filter((p) => p.pricePaise < 300000);
    } else if (priceFilter === "3000_5000") {
      list = list.filter(
        (p) => p.pricePaise >= 300000 && p.pricePaise <= 500000
      );
    } else if (priceFilter === "ABOVE_5000") {
      list = list.filter((p) => p.pricePaise > 500000);
    }

    if (sortBy === "PRICE_ASC") {
      list.sort((a, b) => a.pricePaise - b.pricePaise);
    } else if (sortBy === "PRICE_DESC") {
      list.sort((a, b) => b.pricePaise - a.pricePaise);
    } else if (sortBy === "DISCOUNT_DESC") {
      list.sort((a, b) => {
        const discA = (a.mrpPaise - a.pricePaise) / (a.mrpPaise || 1);
        const discB = (b.mrpPaise - b.pricePaise) / (b.mrpPaise || 1);
        return discB - discA;
      });
    }

    return list;
  }, [products, activeCategory, activeSubCategory, priceFilter, inStockOnly, sortBy]);

  function handleQuickAdd(product: StoreProduct) {
    const pantExtra =
      product.category === "Dress materials" &&
      product.pantAvailable &&
      (product.pantPricePaise ?? 0) > 0 &&
      pantSelectedMap[product.id]
        ? product.pantPricePaise || 0
        : 0;
    const withPant = pantExtra > 0;

    addItem(
      {
        productId: product.id,
        itemCode: product.itemCode,
        name: withPant ? `${product.name} (+ Pant)` : product.name,
        category: product.category,
        pricePaise: product.pricePaise + pantExtra,
        mrpPaise: product.mrpPaise + pantExtra,
        gstRate: product.gstRate,
        stock: product.stock,
        imageUrl: product.imageUrl,
        includePant: withPant,
        basePricePaise: product.pricePaise,
        pantPricePaise: product.pantPricePaise || 0,
        shippingRatesJson: product.shippingRatesJson || "",
      },
      1
    );
    setAddedId(product.id);
    setTimeout(
      () => setAddedId((prev) => (prev === product.id ? null : prev)),
      1400
    );
  }

  const filterPanelContent = (
    <div className="space-y-7 text-xs">
      <div>
        <h3 className="border-b border-[var(--border-hairline)] pb-2.5 text-[11px] font-semibold tracking-wider text-[var(--text-primary)] uppercase">
          Category
        </h3>
        <ul className="mt-3 space-y-2">
          {categories.map((cat) => {
            const active = activeCategory === cat;
            return (
              <li key={cat}>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory(cat);
                    setActiveSubCategory("All");
                  }}
                  className={`anvi-interactive flex w-full items-center justify-between py-1 text-left ${
                    active
                      ? "font-semibold text-[var(--accent-primary)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span>{cat}</span>
                  {active && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-primary)]" />
                  )}
                </button>
                {getSubCategoriesForCategory(cat).length > 0 && active && (
                  <ul className="mt-1.5 ml-2.5 space-y-1 border-l border-[var(--border-hairline)] pl-3">
                    <li>
                      <button
                        type="button"
                        onClick={() => setActiveSubCategory("All")}
                        className={`w-full py-0.5 text-left text-[11px] ${
                          activeSubCategory === "All"
                            ? "font-semibold text-[var(--accent-primary)]"
                            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        All {cat}
                      </button>
                    </li>
                    {getSubCategoriesForCategory(cat).map((sub) => (
                      <li key={sub}>
                        <button
                          type="button"
                          onClick={() => setActiveSubCategory(sub)}
                          className={`w-full py-0.5 text-left text-[11px] ${
                            activeSubCategory === sub
                              ? "font-semibold text-[var(--accent-primary)]"
                              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          {sub}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        <h3 className="border-b border-[var(--border-hairline)] pb-2.5 text-[11px] font-semibold tracking-wider text-[var(--text-primary)] uppercase">
          Price
        </h3>
        <ul className="mt-3 space-y-2">
          {(
            [
              ["ALL", "All Prices"],
              ["UNDER_3000", "Under ₹3,000"],
              ["3000_5000", "₹3,000 – ₹5,000"],
              ["ABOVE_5000", "Above ₹5,000"],
            ] as [PriceFilter, string][]
          ).map(([val, label]) => {
            const active = priceFilter === val;
            return (
              <li key={val}>
                <button
                  type="button"
                  onClick={() => setPriceFilter(val)}
                  className={`anvi-interactive flex w-full items-center justify-between py-1 text-left ${
                    active
                      ? "font-semibold text-[var(--accent-primary)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span>{label}</span>
                  {active && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-primary)]" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        <h3 className="border-b border-[var(--border-hairline)] pb-2.5 text-[11px] font-semibold tracking-wider text-[var(--text-primary)] uppercase">
          Availability
        </h3>
        <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-[var(--text-primary)]">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent-primary)]"
          />
          <span>Ready to Ship (In Stock)</span>
        </label>
      </div>

      <button
        type="button"
        onClick={clearAllFilters}
        className="anvi-interactive w-full rounded-full border border-[var(--border-strong)] py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
      >
        Clear All Filters
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <SplashIntro />
      <OfferPopup />
      <CustomizationModal
        open={Boolean(customProduct)}
        onClose={() => setCustomProduct(null)}
        product={customProduct}
      />
      <SizeChartModal
        open={sizeChartOpen}
        onClose={() => setSizeChartOpen(false)}
      />
      <Navbar
        onSelectCategory={(cat, sub) => {
          setActiveCategory(cat);
          setActiveSubCategory(sub || "All");
          setQuery("");
          setProducts(initialProducts);
          setExactMatchNotice(null);
        }}
        onFocusSearch={() => {
          searchInputRef.current?.focus();
          searchInputRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
        }}
      />
      <CartDrawer />

      {/* Search-first mode when typing/searching; full Hero + Categories when cleared */}
      {query.trim().length > 0 ? (
        <section className="border-b border-[var(--border-hairline)] bg-[var(--bg-banner)] px-4 py-3 sm:px-6 lg:px-10">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2">
            <form
              onSubmit={(e) => handleSearch(e)}
              className="flex flex-1 items-center gap-2"
            >
              <div className="relative flex-1">
                <Barcode
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--accent-gold)]"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => {
                    const val = e.target.value;
                    setQuery(val);
                    if (!val.trim()) {
                      setProducts(initialProducts);
                      setExactMatchNotice(null);
                    }
                  }}
                  placeholder="Search code (e.g. ANV-101) or style..."
                  aria-label="Search by unique product code or style"
                  className="h-10 w-full rounded-full border border-[var(--border-strong)] bg-white pr-4 pl-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
                />
              </div>
              <button
                type="submit"
                disabled={searching}
                className="anvi-interactive inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-5 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{searching ? "..." : "Find"}</span>
              </button>
            </form>
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex h-10 items-center gap-1 rounded-full border border-[var(--border-strong)] bg-white px-4 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
            >
              <X className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Gold & White Luxury Hero */}
          <section
            ref={heroRef}
            className="border-b border-[var(--border-hairline)] bg-[var(--bg-banner)] text-[var(--text-primary)]"
          >
            <div className="mx-auto grid w-full grid-cols-1 items-center gap-6 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-12 lg:gap-8 lg:px-10 lg:py-10">
              <div className="lg:col-span-7">
                <h1 className="hero-reveal font-serif text-3xl leading-[1.08] font-semibold tracking-tight text-[var(--text-primary)] sm:text-5xl lg:text-[58px]">
                  {config.heroTitle}{" "}
                  <span className="italic text-[var(--accent-gold)]">
                    {config.heroHighlight}
                  </span>
                </h1>

                <p className="hero-reveal mt-4 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
                  {config.heroSubtitle}
                </p>

                {/* Compact Unique Product Code Search */}
                <form
                  onSubmit={(e) => handleSearch(e)}
                  className="hero-reveal mt-5 flex max-w-lg items-center gap-2"
                >
                  <div className="relative flex-1">
                    <Barcode
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--accent-gold)]"
                      aria-hidden="true"
                    />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={query}
                      onChange={(e) => {
                        const val = e.target.value;
                        setQuery(val);
                        if (!val.trim()) {
                          setProducts(initialProducts);
                          setExactMatchNotice(null);
                        }
                      }}
                      placeholder="Search code (ANV-101) or style..."
                      aria-label="Search by unique product code or style"
                      className="h-10 w-full rounded-full border border-[var(--border-strong)] bg-white pr-3 pl-10 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] sm:text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={searching}
                    className="anvi-interactive inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-5 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
                  >
                    <Search className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{searching ? "..." : "Find"}</span>
                  </button>
                </form>

                {/* Quick Collection Jumps (Desktop only; on mobile these live inside the 3-line menu) */}
                <div className="hero-reveal mt-5 hidden lg:flex lg:flex-wrap lg:items-center lg:gap-2.5">
                  {config.navCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setActiveCategory(cat);
                        document
                          .getElementById("catalog")
                          ?.scrollIntoView({ behavior: "smooth" });
                      }}
                      className="anvi-interactive inline-flex w-full items-center justify-between gap-2 rounded-full border border-[var(--border-strong)] bg-white px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-primary)] sm:w-auto sm:justify-center"
                    >
                      <span>Explore {cat}</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent-gold)]" />
                    </button>
                  ))}
                </div>
              </div>

          <div className="hero-reveal lg:col-span-5">
            {(() => {
              const clearanceItems = initialProducts.filter(
                (p) => p.isClearance
              );

              return (
                <Link
                  href="/clearance"
                  className="group relative flex min-h-[300px] flex-col justify-between overflow-hidden rounded-2xl border-2 border-[var(--accent-gold)]/80 bg-[#1B120E] p-6 text-white shadow-xl transition-transform hover:-translate-y-0.5 sm:min-h-[350px] sm:p-7"
                >
                  <img
                    src="/brand/clearance-bg.jpg"
                    alt="Label Anvi Silk Clearance Sale"
                    className="anvi-interactive absolute inset-0 h-full w-full object-cover object-center group-hover:scale-[1.03]"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/30" />

                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-gold-bright)]/60 bg-black/45 px-3.5 py-1 text-[10px] font-semibold tracking-[0.18em] text-[var(--accent-gold-bright)] uppercase backdrop-blur-md">
                      <Sparkles className="h-3 w-3" />
                      <span>Limited Time Offer</span>
                    </span>
                    {clearanceItems.length > 0 && (
                      <span className="rounded-full bg-[var(--accent-gold-bright)] px-3 py-0.5 font-mono text-[10px] font-bold text-[#1B120E] shadow">
                        {clearanceItems.length}{" "}
                        {clearanceItems.length === 1 ? "Style" : "Styles"}
                      </span>
                    )}
                  </div>

                  <div className="relative z-10 my-5">
                    <p className="font-mono text-[11px] font-medium tracking-[0.22em] text-[#F7DF94] uppercase drop-shadow">
                      Label Anvi Special Edit
                    </p>
                    <h2 className="mt-1.5 font-serif text-3xl leading-tight font-semibold text-white drop-shadow-md sm:text-4xl">
                      Clearance{" "}
                      <span className="italic text-[#F7DF94]">
                        Sale
                      </span>
                    </h2>
                    <p className="mt-2 max-w-sm text-xs leading-relaxed text-white/90 drop-shadow sm:text-sm">
                      Handpicked sarees, dress materials, and festive pieces at
                      exclusive markdown prices while stocks last.
                    </p>
                  </div>

                  <div className="relative z-10 flex items-center justify-between gap-3 border-t border-white/25 pt-4">
                    {clearanceItems.length > 0 ? (
                      <div className="flex items-center -space-x-2">
                        {clearanceItems.slice(0, 3).map((item) => (
                          <img
                            key={item.id}
                            src={item.imageUrl}
                            alt={item.name}
                            className="h-9 w-9 rounded-full border-2 border-[#F7DF94] object-cover object-top shadow"
                          />
                        ))}
                      </div>
                    ) : (
                      <span className="text-[11px] font-medium text-[#F7DF94]">
                        Up to 40% Off · Direct Dispatch
                      </span>
                    )}

                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#F7DF94] px-4 py-2 text-xs font-semibold text-[#1B120E] shadow transition-transform group-hover:translate-x-0.5">
                      <span>Shop Clearance</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              );
            })()}
          </div>
        </div>
      </section>

      {/* Editorial 3-Category Showcase Band */}
      <section className="w-full border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-6 sm:px-6 lg:px-10">
        <div className="mx-auto grid max-w-4xl grid-cols-3 divide-x divide-white/25 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] shadow-sm">
          {[
            {
              title: config.navCategories[0] || "Sarees",
              subtitle: "Banarasi Silks, Chanderi & Organza",
              image: "/products/anv-103.jpg",
            },
            {
              title: config.navCategories[1] || "Dress materials",
              subtitle: "Unstitched Three-Piece Sets",
              image: "/products/anv-104.jpg",
            },
            {
              title: config.navCategories[2] || "Ready to wear blouses",
              subtitle: "Tailored Festive & Silk Blouses",
              image: "/products/anv-108.jpg",
            },
          ].map((catCard) => (
            <button
              key={catCard.title}
              type="button"
              onClick={() => {
                setActiveCategory(catCard.title);
                document
                  .getElementById("catalog")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
              className="group relative w-full min-w-0 overflow-hidden text-left"
            >
              <img
                src={catCard.image}
                alt={catCard.title}
                className="anvi-interactive aspect-[3/4] w-full object-cover object-top group-hover:scale-[1.03] sm:aspect-[4/3]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
              <div className="absolute right-0 bottom-0 left-0 flex items-end justify-between gap-1.5 p-2.5 text-white sm:p-4">
                <div className="min-w-0">
                  <p className="font-serif text-xs leading-tight font-semibold sm:text-lg lg:text-xl">
                    {catCard.title}
                  </p>
                  <p className="mt-0.5 hidden truncate text-[10px] text-white/80 sm:block sm:text-[11px]">
                    {catCard.subtitle}
                  </p>
                </div>
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm sm:h-8 sm:w-8">
                  <ArrowRight className="h-3 w-3 sm:h-4 sm:w-4" />
                </span>
              </div>
              </button>
            ))}
          </div>
        </section>
        </>
      )}

      {/* Libas-Style Full-Screen Faceted Collection Layout */}
      <main id="catalog" className="w-full px-4 py-8 sm:px-6 lg:px-10">
        {/* Top Toolbar */}
        <div className="flex flex-col gap-3.5 border-b border-[var(--border-hairline)] pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 lg:flex-col lg:items-start">
            <h2 className="font-serif text-2xl font-semibold text-[var(--text-primary)] sm:text-3xl">
              {activeCategory === "All"
                ? "All Ethnic Wear"
                : getSubCategoriesForCategory(activeCategory).length > 0 &&
                    activeSubCategory !== "All"
                  ? `${activeCategory} — ${activeSubCategory}`
                  : activeCategory}
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {displayedProducts.length} style(s) available
            </p>
            {exactMatchNotice && (
              <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[var(--status-success)]/10 px-3 py-1 text-xs font-medium text-[var(--status-success)]">
                <PackageCheck className="h-3.5 w-3.5" />
                <span>{exactMatchNotice}</span>
              </span>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 lg:justify-end">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-medium text-[var(--text-primary)] lg:hidden"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Filters</span>
            </button>

            <div className="flex items-center gap-2 text-xs">
              <label
                htmlFor="sort-select"
                className="whitespace-nowrap text-[var(--text-secondary)]"
              >
                Sort by:
              </label>
              <select
                id="sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="h-9 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-xs font-medium text-[var(--text-primary)]"
              >
                <option value="FEATURED">Featured</option>
                <option value="PRICE_ASC">Price: Low to High</option>
                <option value="PRICE_DESC">Price: High to Low</option>
                <option value="DISCOUNT_DESC">Biggest Savings</option>
              </select>
            </div>
          </div>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          {/* Desktop Left Faceted Filter Sidebar */}
          <aside className="hidden lg:col-span-2 lg:block">
            <div className="sticky top-28">{filterPanelContent}</div>
          </aside>

          {/* Product Grid */}
          <div className="lg:col-span-10">
            {/* Mobile Quick Category Strip */}
            <div className="mb-3 flex gap-2 overflow-x-auto pb-1 lg:hidden">
              {categories.map((cat) => {
                const active = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setActiveCategory(cat);
                      setActiveSubCategory("All");
                    }}
                    className={`anvi-interactive shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium ${
                      active
                        ? "bg-[var(--accent-gold)] text-white"
                        : "border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            {/* Sub-Sections Strip (visible when Sarees or Dress materials is selected) */}
            {getSubCategoriesForCategory(activeCategory).length > 0 && (
              <div className="mb-5 flex gap-2 overflow-x-auto pb-1.5">
                <button
                  type="button"
                  onClick={() => setActiveSubCategory("All")}
                  className={`anvi-interactive shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium ${
                    activeSubCategory === "All"
                      ? "bg-[var(--bg-dark)] text-white"
                      : "border border-[var(--border-strong)] bg-white text-[var(--text-primary)] hover:border-[var(--accent-gold)]"
                  }`}
                >
                  All {activeCategory}
                </button>
                {getSubCategoriesForCategory(activeCategory).map((sub) => {
                  const subActive = activeSubCategory === sub;
                  return (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => setActiveSubCategory(sub)}
                      className={`anvi-interactive shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium ${
                        subActive
                          ? "bg-[var(--bg-dark)] text-white"
                          : "border border-[var(--border-strong)] bg-white text-[var(--text-primary)] hover:border-[var(--accent-gold)]"
                      }`}
                    >
                      {sub}
                    </button>
                  );
                })}
              </div>
            )}

            {displayedProducts.length === 0 ? (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-12 text-center">
                <p className="font-serif text-xl font-medium text-[var(--text-primary)]">
                  No styles match your current filters.
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Try clearing filters or verifying the unique product code.
                </p>
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="anvi-interactive mt-5 rounded-full bg-[var(--accent-primary)] px-6 py-2.5 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-4 sm:gap-y-8 md:grid-cols-3 xl:grid-cols-4">
                {displayedProducts.map((product) => {
                  const isOut = product.stock <= 0;
                  const isAdded = addedId === product.id;
                  const discountPct =
                    product.mrpPaise > product.pricePaise
                      ? Math.round(
                          ((product.mrpPaise - product.pricePaise) /
                            product.mrpPaise) *
                            100
                        )
                      : 0;

                  return (
                    <article
                      key={product.id}
                      className="anvi-product-card group flex min-w-0 flex-col"
                    >
                      <div className="relative overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
                        <Link
                          href={`/products/${encodeURIComponent(
                            product.itemCode
                          )}`}
                          className="block"
                        >
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            loading="lazy"
                            decoding="async"
                            className="anvi-interactive aspect-[3/4] w-full object-cover object-top group-hover:scale-[1.03]"
                          />
                        </Link>

                        {discountPct > 0 && (
                          <span className="pointer-events-none absolute top-2.5 left-2.5 rounded border border-[var(--accent-gold-soft)] bg-white/95 px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--accent-primary)]">
                            {discountPct}% OFF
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
                          className="anvi-interactive absolute top-2.5 right-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-white/95 text-[var(--text-primary)] shadow-sm hover:border-[var(--accent-primary)]"
                        >
                          <Heart
                            className={`h-4 w-4 ${
                              isWishlisted(product.id)
                                ? "fill-[var(--status-danger)] text-[var(--status-danger)]"
                                : "text-[var(--text-primary)]"
                            }`}
                          />
                        </button>

                        <div className="absolute right-2.5 bottom-2.5 left-2.5 hidden gap-1.5 sm:flex sm:translate-y-1 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100 anvi-interactive">
                          <button
                            type="button"
                            disabled={isOut}
                            onClick={() => handleQuickAdd(product)}
                            className="anvi-interactive flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--bg-dark)]/95 text-xs font-medium text-white hover:bg-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {isOut ? (
                              <span>Sold Out</span>
                            ) : isAdded ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                <span>Added</span>
                              </>
                            ) : (
                              <>
                                <Plus className="h-3.5 w-3.5" />
                                <span>Quick Add</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setQuickViewProduct(product)}
                            aria-label={`Quick view ${product.name}`}
                            className="anvi-interactive flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/95 text-[var(--text-primary)] hover:bg-[var(--accent-gold)] hover:text-white"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-medium text-[var(--text-secondary)]">
                            {product.itemCode}
                          </span>
                          {product.stock > 0 && product.stock <= 10 ? (
                            <span className="font-mono text-[10px] font-semibold text-[var(--accent-gold)]">
                              Only {product.stock} left
                            </span>
                          ) : (
                            <span className="text-[11px] text-[var(--text-secondary)]">
                              {product.category}
                            </span>
                          )}
                        </div>

                        <Link
                          href={`/products/${encodeURIComponent(
                            product.itemCode
                          )}`}
                          className="mt-1 block truncate text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                        >
                          {product.name}
                        </Link>

                        <div className="mt-1 flex flex-wrap items-baseline gap-1.5 sm:gap-2">
                          <span className="text-sm font-semibold text-[var(--text-primary)]">
                            {formatINR(product.pricePaise)}
                          </span>
                          {product.mrpPaise > product.pricePaise && (
                            <span className="text-xs text-[var(--text-secondary)] line-through">
                              {formatINR(product.mrpPaise)}
                            </span>
                          )}
                          {discountPct > 0 && (
                            <span className="text-[11px] font-semibold text-[var(--accent-primary)]">
                              ({discountPct}% OFF)
                            </span>
                          )}
                        </div>

                        {product.category === "Dress materials" &&
                          ((product.pieceType && product.pieceType !== "NA") ||
                            (product.pantAvailable &&
                              (product.pantPricePaise ?? 0) > 0)) && (
                            <div className="mt-1.5 flex flex-wrap gap-1 text-[10px]">
                              {product.pieceType &&
                                product.pieceType !== "NA" && (
                                  <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[var(--text-secondary)]">
                                    Set:{" "}
                                    <strong className="font-medium text-[var(--text-primary)]">
                                      {product.pieceType}
                                    </strong>
                                  </span>
                                )}
                              {product.pantAvailable &&
                                (product.pantPricePaise ?? 0) > 0 && (
                                  <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[var(--text-secondary)]">
                                    Pant:{" "}
                                    <strong className="font-medium text-[var(--text-primary)]">
                                      +{formatINR(product.pantPricePaise || 0)}
                                    </strong>
                                  </span>
                                )}
                            </div>
                          )}

                        {product.category === "Sarees" &&
                          ((product.blouseType && product.blouseType !== "NA") ||
                            (product.stitchingType &&
                              product.stitchingType !== "NA")) && (
                            <div className="mt-1.5 flex flex-wrap gap-1 text-[10px]">
                              {product.blouseType &&
                                product.blouseType !== "NA" && (
                                  <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[var(--text-secondary)]">
                                    Blouse:{" "}
                                    <strong className="font-medium text-[var(--text-primary)]">
                                      {product.blouseType}
                                    </strong>
                                  </span>
                                )}
                              {product.stitchingType &&
                                product.stitchingType !== "NA" && (
                                  <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[var(--text-secondary)]">
                                    Stitching:{" "}
                                    <strong className="font-medium text-[var(--text-primary)]">
                                      {product.stitchingType}
                                    </strong>
                                  </span>
                                )}
                            </div>
                          )}

                        <button
                          type="button"
                          disabled={isOut}
                          onClick={() => handleQuickAdd(product)}
                          className="anvi-interactive mt-2.5 flex h-8 w-full items-center justify-center gap-1 rounded-full border border-[var(--border-strong)] bg-white text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-gold)] sm:hidden disabled:opacity-50"
                        >
                          {isOut ? (
                            <span>Sold Out</span>
                          ) : isAdded ? (
                            <>
                              <Check className="h-3 w-3" />
                              <span>Added</span>
                            </>
                          ) : (
                            <>
                              <Plus className="h-3 w-3" />
                              <span>Add to Bag</span>
                            </>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            onClick={() => setMobileFiltersOpen(false)}
            className="fixed inset-0 bg-black/40"
          />
          <div className="relative z-10 flex h-full w-72 flex-col bg-[var(--bg-canvas)] p-6">
            <div className="mb-6 flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
              <span className="text-xs font-semibold tracking-wider uppercase">
                Filters
              </span>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{filterPanelContent}</div>
          </div>
        </div>
      )}

      {/* Quick View Product Modal */}
      {quickViewProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={quickViewProduct.name}
        >
          <div className="relative grid w-full max-w-2xl grid-cols-1 overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] sm:grid-cols-12">
            <button
              type="button"
              onClick={() => setQuickViewProduct(null)}
              aria-label="Close quick view"
              className="anvi-interactive absolute top-3 right-3 z-10 rounded-full bg-white/90 p-1.5 text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="bg-[var(--bg-subtle)] sm:col-span-5">
              <img
                src={quickViewProduct.imageUrl}
                alt={quickViewProduct.name}
                className="aspect-[3/4] h-full w-full object-cover object-top"
              />
            </div>

            <div className="flex flex-col justify-between p-6 sm:col-span-7">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-medium text-[var(--accent-gold)]">
                    {quickViewProduct.itemCode}
                  </span>
                  <span className="text-xs text-[var(--text-secondary)]">
                    &middot; {quickViewProduct.category}
                  </span>
                </div>

                <h3 className="mt-2 font-serif text-2xl font-semibold text-[var(--text-primary)]">
                  {quickViewProduct.name}
                </h3>

                <div className="mt-3 flex items-baseline gap-2.5">
                  <span className="text-xl font-semibold">
                    {formatINR(
                      quickViewProduct.pricePaise +
                        (quickViewProduct.category === "Dress materials" &&
                        quickViewProduct.pantAvailable &&
                        (quickViewProduct.pantPricePaise ?? 0) > 0 &&
                        pantSelectedMap[quickViewProduct.id]
                          ? quickViewProduct.pantPricePaise || 0
                          : 0)
                    )}
                  </span>
                  {quickViewProduct.mrpPaise > quickViewProduct.pricePaise && (
                    <span className="text-sm text-[var(--text-secondary)] line-through">
                      {formatINR(quickViewProduct.mrpPaise)}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  Inclusive of {quickViewProduct.gstRate}% GST &middot;{" "}
                  {quickViewProduct.stock > 0
                    ? `${quickViewProduct.stock} in stock`
                    : "Out of stock"}
                </p>

                <p className="mt-4 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {quickViewProduct.description}
                </p>

                {quickViewProduct.category === "Sarees" &&
                  ((quickViewProduct.blouseType &&
                    quickViewProduct.blouseType !== "NA") ||
                    (quickViewProduct.stitchingType &&
                      quickViewProduct.stitchingType !== "NA")) && (
                    <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                      {quickViewProduct.blouseType &&
                        quickViewProduct.blouseType !== "NA" && (
                          <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[var(--text-secondary)]">
                            Blouse:{" "}
                            <strong className="font-medium text-[var(--text-primary)]">
                              {quickViewProduct.blouseType}
                            </strong>
                          </span>
                        )}
                      {quickViewProduct.stitchingType &&
                        quickViewProduct.stitchingType !== "NA" && (
                          <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[var(--text-secondary)]">
                            Stitching:{" "}
                            <strong className="font-medium text-[var(--text-primary)]">
                              {quickViewProduct.stitchingType}
                            </strong>
                          </span>
                        )}
                    </div>
                  )}
                {quickViewProduct.category === "Dress materials" &&
                  ((quickViewProduct.pieceType &&
                    quickViewProduct.pieceType !== "NA") ||
                    (quickViewProduct.pantAvailable &&
                      (quickViewProduct.pantPricePaise ?? 0) > 0)) && (
                    <div className="mt-3 space-y-2 text-xs">
                      {quickViewProduct.pieceType &&
                        quickViewProduct.pieceType !== "NA" && (
                          <div className="flex flex-wrap gap-2 text-[11px]">
                            <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[var(--text-secondary)]">
                              Set:{" "}
                              <strong className="font-medium text-[var(--text-primary)]">
                                {quickViewProduct.pieceType}
                              </strong>
                            </span>
                          </div>
                        )}
                      {quickViewProduct.pantAvailable &&
                        (quickViewProduct.pantPricePaise ?? 0) > 0 && (
                          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-white px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-gold)]">
                            <input
                              type="checkbox"
                              checked={Boolean(
                                pantSelectedMap[quickViewProduct.id]
                              )}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setPantSelectedMap((prev) => ({
                                  ...prev,
                                  [quickViewProduct.id]: checked,
                                }));
                                toggleItemPant(quickViewProduct.id, checked);
                              }}
                              className="h-4 w-4 shrink-0 accent-[var(--accent-primary)]"
                            />
                            <span>
                              Add Matching Pant (+
                              {formatINR(quickViewProduct.pantPricePaise || 0)})
                            </span>
                          </label>
                        )}
                    </div>
                  )}
              </div>

              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  type="button"
                  disabled={quickViewProduct.stock <= 0}
                  onClick={() => {
                    handleQuickAdd(quickViewProduct);
                    setQuickViewProduct(null);
                  }}
                  className="anvi-interactive h-11 w-full rounded-full bg-[var(--accent-primary)] text-xs font-semibold tracking-wider text-white uppercase hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
                >
                  {quickViewProduct.stock <= 0
                    ? "Sold Out"
                    : `Add to Bag — ${formatINR(
                        quickViewProduct.pricePaise +
                          (quickViewProduct.category === "Dress materials" &&
                          quickViewProduct.pantAvailable &&
                          (quickViewProduct.pantPricePaise ?? 0) > 0 &&
                          pantSelectedMap[quickViewProduct.id]
                            ? quickViewProduct.pantPricePaise || 0
                            : 0)
                      )}`}
                </button>
                <Link
                  href={`/products/${encodeURIComponent(
                    quickViewProduct.itemCode
                  )}`}
                  className="anvi-interactive flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-gold)]"
                >
                  <span>View Full Details</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      <footer className="mt-8 border-t-2 border-[var(--accent-gold)] bg-[var(--bg-dark)] px-4 py-6 text-xs text-white/85 sm:px-6 lg:px-10">
        <div className="mx-auto flex w-full flex-col gap-5">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
            {/* Brand Identity */}
            <div className="flex items-start gap-3 sm:items-center">
              <img
                src="/brand/label-anvi-logo-gold.png"
                alt={`${config.storeName} Logo`}
                className="h-9 w-9 shrink-0 object-contain"
              />
              <div className="min-w-0">
                <p
                  style={{ fontFamily: "var(--font-brand)" }}
                  className="text-sm font-semibold tracking-[0.18em] text-[#F7DF94] uppercase"
                >
                  {config.storeName}
                </p>
                <a
                  href="https://www.google.com/maps/place/Label+Anvi/@17.4697502,78.3578651,20z/data=!4m6!3m5!1s0x3bcb9350b3e72985:0x34cd6093407d7431!8m2!3d17.4697502!4d78.3581196!16s%2Fg%2F11j1ckjg9m?authuser=0&entry=ttu&g_ep=EgoyMDI2MTIxNi4wIKXMDSoASAFQAw%3D%3D"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1.5 inline-flex items-start gap-1.5 text-[11px] leading-snug text-[var(--accent-gold-soft)] hover:text-[var(--accent-gold-bright)]"
                >
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-gold-bright)]" />
                  <span>
                    Store Location: 1st Floor, Seshadri Marg, opposite Ratnadeep
                    Supermarket, Kondapur, Raghavendra Colony, Gachibowli,
                    Hyderabad, Telangana 500084
                  </span>
                </a>
              </div>
            </div>

            {/* Structured Links (2-column grid on mobile, inline on desktop) */}
            <nav
              aria-label="Footer navigation"
              className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-white/90 sm:flex sm:flex-wrap sm:items-center sm:gap-6"
            >
              <Link href="/about" className="hover:text-[var(--accent-gold-bright)]">
                About Us
              </Link>
              <Link href="/fabric-care" className="hover:text-[var(--accent-gold-bright)]">
                Fabric Care
              </Link>
              <Link href="/terms" className="hover:text-[var(--accent-gold-bright)]">
                Terms &amp; Conditions
              </Link>
              <Link href="/policies" className="hover:text-[var(--accent-gold-bright)]">
                Shipping &amp; Returns
              </Link>
              <Link href="/track" className="hover:text-[var(--accent-gold-bright)]">
                Track Order
              </Link>
              <button
                type="button"
                onClick={() => setSizeChartOpen(true)}
                className="text-left hover:text-[var(--accent-gold-bright)]"
              >
                Blouse Size Chart
              </button>
              <Link href="/checkout" className="hover:text-[var(--accent-gold-bright)]">
                Checkout
              </Link>
            </nav>
          </div>

          {/* Integrated Trust Pillars + Copyright inside Footer */}
          <div className="flex flex-col justify-between gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center">
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6">
              <span className="inline-flex items-center gap-2 text-[11px] text-white/85">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--accent-gold-bright)]" />
                <span>Direct Billbook Availability</span>
              </span>
              <span className="inline-flex items-center gap-2 text-[11px] text-white/85">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--accent-gold-bright)]" />
                <span>GST-Inclusive Pricing</span>
              </span>
              <span className="inline-flex items-center gap-2 text-[11px] text-white/85">
                <Truck className="h-3.5 w-3.5 shrink-0 text-[var(--accent-gold-bright)]" />
                <span>Pan-India Insured Dispatch</span>
              </span>
            </div>

            <div className="flex flex-col gap-3 sm:items-end">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={`https://wa.me/91${(config.supportPhone || "9949178565").replace(/\D/g, "").slice(-10)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Chat on WhatsApp"
                  title="WhatsApp"
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-3 text-[11px] font-medium text-[var(--accent-gold-bright)] transition-colors hover:border-[var(--accent-gold-bright)] hover:bg-white/10"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  >
                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                  </svg>
                  <span>WhatsApp</span>
                </a>
                <a
                  href="https://www.instagram.com/labelanvi.sarees/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Follow @labelanvi.sarees on Instagram"
                  title="@labelanvi.sarees"
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-3 text-[11px] font-medium text-[var(--accent-gold-bright)] transition-colors hover:border-[var(--accent-gold-bright)] hover:bg-white/10"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  >
                    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                  </svg>
                  <span>@labelanvi.sarees</span>
                </a>
                <a
                  href="https://www.instagram.com/label.anvi/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Follow @label.anvi on Instagram"
                  title="@label.anvi"
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-3 text-[11px] font-medium text-[var(--accent-gold-bright)] transition-colors hover:border-[var(--accent-gold-bright)] hover:bg-white/10"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  >
                    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                  </svg>
                  <span>@label.anvi</span>
                </a>
              </div>

              <p className="text-[11px] text-[var(--accent-gold-soft)]">
                &copy; {new Date().getFullYear()} {config.storeName}. All rights reserved.
                {config.supportPhone ? ` · Support: ${config.supportPhone}` : ""}
                {config.ownerEmail ? (
                  <>
                    {" · "}
                    <a
                      href={`mailto:${config.ownerEmail}`}
                      className="underline-offset-2 hover:underline"
                    >
                      {config.ownerEmail}
                    </a>
                  </>
                ) : null}
              </p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
