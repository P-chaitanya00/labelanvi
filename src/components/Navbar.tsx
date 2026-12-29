"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, Heart, Menu, Package, Ruler, Scissors, Search, ShieldCheck, ShoppingBag, Truck, User, UserCheck, X } from "lucide-react";
import { useWishlist } from "./WishlistProvider";
import { useCustomerAuth } from "./CustomerAuthProvider";
import { useStoreConfig } from "./StoreConfigProvider";
import { CustomerAuthModal } from "./CustomerAuthModal";
import { CustomizationModal } from "./CustomizationModal";
import { SizeChartModal } from "./SizeChartModal";
import { WishlistDrawer } from "./WishlistDrawer";
import { SearchOverlay } from "./SearchOverlay";
import { getSubCategoriesForCategory } from "@/config/saree-subcategories";

export function Navbar({
  onFocusSearch,
  onSelectCategory,
}: {
  onFocusSearch?: () => void;
  onSelectCategory?: (category: string, subCategory?: string) => void;
}) {
  const { wishlistCount, setDrawerOpen: setWishlistOpen } = useWishlist();
  const { user: customerUser, setUser: setCustomerUser } = useCustomerAuth();
  const config = useStoreConfig();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [sizeChartOpen, setSizeChartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [expandedMobileCat, setExpandedMobileCat] = useState<string | null>(
    null
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!mobileMenuOpen && !authModalOpen && !customModalOpen) return;
    window.history.pushState({ anviNavOverlay: true }, "");
    const onPop = () => {
      setMobileMenuOpen(false);
      setAuthModalOpen(false);
      setCustomModalOpen(false);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [mobileMenuOpen, authModalOpen, customModalOpen]);

  const navCategories = config.navCategories;

  return (
    <header className="sticky top-0 z-30 bg-[var(--bg-dark)] text-white">
      <div className="border-b-2 border-[var(--accent-gold)]">
        <div className="mx-auto flex h-16 w-full items-center justify-between gap-2 px-3 sm:h-[74px] sm:gap-4 sm:px-6 lg:px-10">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="anvi-interactive inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--accent-gold)]/50 text-[var(--accent-gold-bright)] sm:h-10 sm:w-10 lg:hidden"
            >
              <Menu className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>

            <Link
              href="/"
              className="inline-flex min-w-0 items-center gap-1.5 sm:gap-3"
            >
              <img
                src="/brand/label-anvi-logo-gold.png"
                alt={`${config.storeName} Logo`}
                className="h-8 w-8 shrink-0 object-contain sm:h-12 sm:w-12"
              />
              <span
                style={{ fontFamily: "var(--font-brand)" }}
                className="truncate whitespace-nowrap text-xs font-semibold tracking-[0.14em] text-[#F7DF94] uppercase sm:text-lg sm:tracking-[0.2em]"
              >
                {config.storeName}
              </span>
            </Link>
          </div>

          <nav
            aria-label="Primary categories"
            className="hidden items-center gap-3 text-xs font-medium tracking-wide text-white uppercase lg:flex xl:gap-4 xl:text-sm"
          >
            {navCategories.map((cat) => {
              const subs = getSubCategoriesForCategory(cat);
              if (subs.length > 0) {
                return (
                  <div key={cat} className="group relative">
                    {onSelectCategory ? (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCategory(cat, "All");
                          document
                            .getElementById("catalog")
                            ?.scrollIntoView({ behavior: "smooth" });
                        }}
                        className="anvi-interactive inline-flex h-10 items-center gap-1 rounded-full border border-[var(--accent-gold)]/50 bg-white/10 px-4 hover:border-[var(--accent-gold-bright)] hover:bg-white/15 hover:text-[var(--accent-gold-bright)]"
                      >
                        <span>{cat}</span>
                        <ChevronDown className="h-3.5 w-3.5 text-[var(--accent-gold-bright)]" />
                      </button>
                    ) : (
                      <Link
                        href={`/?category=${encodeURIComponent(cat)}#catalog`}
                        className="anvi-interactive inline-flex h-10 items-center gap-1 rounded-full border border-[var(--accent-gold)]/50 bg-white/10 px-4 hover:border-[var(--accent-gold-bright)] hover:bg-white/15 hover:text-[var(--accent-gold-bright)]"
                      >
                        <span>{cat}</span>
                        <ChevronDown className="h-3.5 w-3.5 text-[var(--accent-gold-bright)]" />
                      </Link>
                    )}
                    <div className="invisible absolute top-full left-0 z-40 mt-2 w-56 rounded-2xl border border-[var(--accent-gold)]/40 bg-[var(--bg-canvas)] p-2 text-xs text-[var(--text-primary)] opacity-0 shadow-2xl transition-all duration-150 group-hover:visible group-hover:opacity-100">
                      {onSelectCategory ? (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectCategory(cat, "All");
                            document
                              .getElementById("catalog")
                              ?.scrollIntoView({ behavior: "smooth" });
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left font-semibold text-[var(--accent-primary)] hover:bg-[var(--bg-subtle)]"
                        >
                          <span>All {cat}</span>
                        </button>
                      ) : (
                        <Link
                          href={`/?category=${encodeURIComponent(cat)}#catalog`}
                          className="flex w-full items-center justify-between rounded-lg px-3 py-2 font-semibold text-[var(--accent-primary)] hover:bg-[var(--bg-subtle)]"
                        >
                          <span>All {cat}</span>
                        </Link>
                      )}
                      <div className="my-1 border-t border-[var(--border-hairline)]" />
                      <div className="max-h-72 overflow-y-auto">
                        {subs.map((sub) =>
                          onSelectCategory ? (
                            <button
                              key={sub}
                              type="button"
                              onClick={() => {
                                onSelectCategory(cat, sub);
                                document
                                  .getElementById("catalog")
                                  ?.scrollIntoView({ behavior: "smooth" });
                              }}
                              className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left normal-case hover:bg-[var(--bg-subtle)] hover:text-[var(--accent-primary)]"
                            >
                              <span>{sub}</span>
                            </button>
                          ) : (
                            <Link
                              key={sub}
                              href={`/?category=${encodeURIComponent(cat)}&sub=${encodeURIComponent(sub)}#catalog`}
                              className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 normal-case hover:bg-[var(--bg-subtle)] hover:text-[var(--accent-primary)]"
                            >
                              <span>{sub}</span>
                            </Link>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                );
              }
              return onSelectCategory ? (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    onSelectCategory(cat, "All");
                    document
                      .getElementById("catalog")
                      ?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="anvi-interactive inline-flex h-10 items-center rounded-full border border-[var(--accent-gold)]/50 bg-white/10 px-4 hover:border-[var(--accent-gold-bright)] hover:bg-white/15 hover:text-[var(--accent-gold-bright)]"
                >
                  {cat}
                </button>
              ) : (
                <Link
                  key={cat}
                  href={`/?category=${encodeURIComponent(cat)}#catalog`}
                  className="anvi-interactive inline-flex h-10 items-center rounded-full border border-[var(--accent-gold)]/50 bg-white/10 px-4 hover:border-[var(--accent-gold-bright)] hover:bg-white/15 hover:text-[var(--accent-gold-bright)]"
                >
                  {cat}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => setCustomModalOpen(true)}
              className="anvi-interactive inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--accent-gold)]/50 bg-white/10 px-4 hover:border-[var(--accent-gold-bright)] hover:bg-white/15 hover:text-[var(--accent-gold-bright)]"
            >
              <Scissors className="h-3.5 w-3.5 text-[var(--accent-gold-bright)]" />
              <span>Customization</span>
            </button>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search products"
              title="Search"
              className="anvi-interactive inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--accent-gold)]/50 bg-white/10 text-sm font-medium text-white hover:border-[var(--accent-gold-bright)] hover:bg-white/15 sm:h-10 sm:w-auto sm:gap-2 sm:px-4"
            >
              <Search className="h-4 w-4 shrink-0 text-[var(--accent-gold-bright)]" aria-hidden="true" />
              <span className="hidden sm:inline">Search</span>
            </button>
            <button
              type="button"
              onClick={() => setWishlistOpen(true)}
              aria-label={`Open wishlist with ${wishlistCount} items`}
              title="Wishlist"
              className="anvi-interactive relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--accent-gold)]/50 bg-white/10 text-white hover:border-[var(--accent-gold-bright)] hover:bg-white/20 sm:h-10 sm:w-10"
            >
              <Heart className="h-4 w-4 text-[var(--accent-gold-bright)]" aria-hidden="true" />
              {wishlistCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--accent-gold-bright)] px-1 font-mono text-[10px] font-bold text-[#064424]">
                  {wishlistCount}
                </span>
              )}
            </button>
            <Link
              href="/orders"
              aria-label="My Orders"
              title="My Orders"
              className="anvi-interactive inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--accent-gold)]/50 bg-white/10 text-sm font-medium text-white hover:border-[var(--accent-gold-bright)] hover:bg-white/15 sm:h-10 sm:w-auto sm:gap-1.5 sm:px-3.5"
            >
              <Package className="h-4 w-4 shrink-0 text-[var(--accent-gold-bright)]" aria-hidden="true" />
              <span className="hidden sm:inline">Orders</span>
            </Link>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              aria-label={
                customerUser
                  ? `Account: ${customerUser.name}`
                  : "Sign in or create account"
              }
              className="anvi-interactive inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--accent-gold)]/50 bg-white/10 text-sm font-medium text-white hover:border-[var(--accent-gold-bright)] hover:bg-white/15 sm:h-10 sm:w-auto sm:gap-1.5 sm:px-3.5"
            >
              {customerUser ? (
                <>
                  <UserCheck className="h-4 w-4 shrink-0 text-[var(--accent-gold-bright)]" aria-hidden="true" />
                  <span className="hidden sm:inline">
                    {customerUser.name.split(" ")[0]}
                  </span>
                </>
              ) : (
                <>
                  <User className="h-4 w-4 shrink-0 text-[var(--accent-gold-bright)]" aria-hidden="true" />
                  <span className="hidden sm:inline">Login</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/40"
          />
          <aside className="relative z-10 flex h-full w-72 flex-col bg-[var(--bg-canvas)] p-6 text-[var(--text-primary)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-4">
              <div className="flex items-center gap-2">
                <img
                  src="/brand/label-anvi-logo-green.png"
                  alt={`${config.storeName} Logo`}
                  className="h-7 w-7 object-contain"
                />
                <span
                  style={{ fontFamily: "var(--font-brand)" }}
                  className="text-sm font-bold tracking-[0.14em] text-[var(--accent-primary)] uppercase"
                >
                  {config.storeName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="rounded-full p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="mt-5 flex flex-1 flex-col gap-1.5 overflow-y-auto text-sm font-medium text-[var(--text-primary)]">
              <p className="px-2 pb-1 text-[10px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
                Collections
              </p>
              {navCategories.map((cat) => {
                const subs = getSubCategoriesForCategory(cat);
                const isExpanded = expandedMobileCat === cat;
                if (subs.length > 0) {
                  return (
                    <div key={cat} className="flex flex-col">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedMobileCat(isExpanded ? null : cat)
                        }
                        aria-expanded={isExpanded}
                        className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                      >
                        <span>{cat}</span>
                        <ChevronDown
                          className={`h-4 w-4 text-[var(--accent-gold)] transition-transform ${
                            isExpanded ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                      {isExpanded && (
                        <div className="mt-1 ml-3 flex flex-col gap-0.5 border-l border-[var(--border-hairline)] pl-3 text-xs">
                          {onSelectCategory ? (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectCategory(cat, "All");
                                setMobileMenuOpen(false);
                                setTimeout(() => {
                                  document
                                    .getElementById("catalog")
                                    ?.scrollIntoView({ behavior: "smooth" });
                                }, 80);
                              }}
                              className="rounded-md px-2.5 py-2 text-left font-semibold text-[var(--accent-primary)] hover:bg-[var(--bg-subtle)]"
                            >
                              All {cat}
                            </button>
                          ) : (
                            <Link
                              href={`/?category=${encodeURIComponent(cat)}#catalog`}
                              onClick={() => setMobileMenuOpen(false)}
                              className="rounded-md px-2.5 py-2 font-semibold text-[var(--accent-primary)] hover:bg-[var(--bg-subtle)]"
                            >
                              All {cat}
                            </Link>
                          )}
                          {subs.map((sub) =>
                            onSelectCategory ? (
                              <button
                                key={sub}
                                type="button"
                                onClick={() => {
                                  onSelectCategory(cat, sub);
                                  setMobileMenuOpen(false);
                                  setTimeout(() => {
                                    document
                                      .getElementById("catalog")
                                      ?.scrollIntoView({ behavior: "smooth" });
                                  }, 80);
                                }}
                                className="rounded-md px-2.5 py-2 text-left text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--accent-primary)]"
                              >
                                {sub}
                              </button>
                            ) : (
                              <Link
                                key={sub}
                                href={`/?category=${encodeURIComponent(cat)}&sub=${encodeURIComponent(sub)}#catalog`}
                                onClick={() => setMobileMenuOpen(false)}
                                className="rounded-md px-2.5 py-2 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--accent-primary)]"
                              >
                                {sub}
                              </Link>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  );
                }
                return onSelectCategory ? (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      onSelectCategory(cat, "All");
                      setMobileMenuOpen(false);
                      setTimeout(() => {
                        document
                          .getElementById("catalog")
                          ?.scrollIntoView({ behavior: "smooth" });
                      }, 80);
                    }}
                    className="flex items-center justify-between rounded-lg px-3 py-2.5 text-left text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  >
                    <span>{cat}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                  </button>
                ) : (
                  <Link
                    key={cat}
                    href={`/?category=${encodeURIComponent(cat)}#catalog`}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-between rounded-lg px-3 py-2.5 text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  >
                    <span>{cat}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                  </Link>
                );
              })}
              <div className="my-2 border-t border-[var(--border-hairline)]" />
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setCustomModalOpen(true);
                }}
                className="inline-flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <Scissors className="h-4 w-4 text-[var(--accent-gold)]" />
                <span>Customization</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setSizeChartOpen(true);
                }}
                className="inline-flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <Ruler className="h-4 w-4 text-[var(--accent-gold)]" />
                <span>Blouse Size Chart</span>
              </button>
              <Link
                href="/orders"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <Package className="h-4 w-4 text-[var(--accent-gold)]" />
                <span>My Orders</span>
              </Link>
              <Link
                href="/track"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <Truck className="h-4 w-4 text-[var(--accent-gold)]" />
                <span>Track Order</span>
              </Link>
              <Link
                href="/checkout"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <ShoppingBag className="h-4 w-4 text-[var(--accent-gold)]" />
                <span>Checkout</span>
              </Link>
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Atelier Admin</span>
              </Link>
            </nav>
          </aside>
        </div>
      )}

      <CustomerAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        user={customerUser}
        onAuthChange={setCustomerUser}
      />
      <CustomizationModal
        open={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
      />
      <SizeChartModal
        open={sizeChartOpen}
        onClose={() => setSizeChartOpen(false)}
      />
      <SearchOverlay
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
      />
      <WishlistDrawer />
    </header>
  );
}
