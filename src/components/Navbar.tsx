"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, Search, ShieldCheck, ShoppingBag, User, UserCheck, X } from "lucide-react";
import { useCart } from "./CartProvider";
import { useStoreConfig } from "./StoreConfigProvider";
import {
  CustomerAuthModal,
  type CustomerProfile,
} from "./CustomerAuthModal";

export function Navbar({
  onFocusSearch,
  onSelectCategory,
}: {
  onFocusSearch?: () => void;
  onSelectCategory?: (category: string) => void;
}) {
  const { totalCount, setDrawerOpen } = useCart();
  const config = useStoreConfig();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [customerUser, setCustomerUser] = useState<CustomerProfile | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.user) setCustomerUser(d.user);
      })
      .catch(() => {});
  }, []);

  const navCategories = config.navCategories;

  return (
    <header className="sticky top-0 z-30 bg-[var(--bg-canvas)]">
      <div className="border-b border-[var(--border-hairline)]">
        <div className="mx-auto flex h-16 w-full items-center justify-between gap-2 px-3 sm:h-[72px] sm:gap-4 sm:px-6 lg:px-10">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="anvi-interactive inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-hairline)] text-[var(--text-primary)] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link
              href="/"
              className="font-serif text-xl font-semibold tracking-[0.14em] text-[var(--text-primary)] uppercase sm:text-3xl sm:tracking-[0.18em]"
            >
              {config.storeName}
            </Link>
          </div>

          <nav
            aria-label="Primary categories"
            className="hidden items-center gap-7 text-sm font-medium tracking-wide text-[var(--text-primary)] uppercase lg:flex"
          >
            {navCategories.map((cat) =>
              onSelectCategory ? (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    onSelectCategory(cat);
                    document
                      .getElementById("catalog")
                      ?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="anvi-interactive hover:text-[var(--accent-primary)]"
                >
                  {cat}
                </button>
              ) : (
                <Link
                  key={cat}
                  href="/#catalog"
                  className="anvi-interactive hover:text-[var(--accent-primary)]"
                >
                  {cat}
                </Link>
              )
            )}
            <Link
              href="/track"
              className="anvi-interactive hover:text-[var(--accent-primary)]"
            >
              Track Order
            </Link>
            <Link
              href="/admin"
              className="anvi-interactive inline-flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--accent-primary)]"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Admin</span>
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            {onFocusSearch && (
              <button
                type="button"
                onClick={onFocusSearch}
                aria-label="Search by code"
                className="anvi-interactive inline-flex h-10 items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3.5 text-sm font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] sm:px-4"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Search Code</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              aria-label={
                customerUser
                  ? `Account: ${customerUser.name}`
                  : "Sign in or create account"
              }
              className="anvi-interactive inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-white px-3 text-sm font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] sm:px-3.5"
            >
              {customerUser ? (
                <>
                  <UserCheck className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                  <span className="hidden sm:inline">
                    {customerUser.name.split(" ")[0]}
                  </span>
                </>
              ) : (
                <>
                  <User className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Login</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={`Open shopping bag with ${totalCount} items`}
              className="anvi-interactive inline-flex h-10 items-center gap-1.5 rounded-full bg-[var(--bg-dark)] px-4 text-sm font-medium text-[var(--text-on-dark)] hover:bg-[var(--accent-primary)] sm:gap-2 sm:px-5"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              <span>Bag ({totalCount})</span>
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
          <aside className="relative z-10 flex h-full w-72 flex-col bg-[var(--bg-canvas)] p-6">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-4">
              <span className="font-serif text-lg font-semibold tracking-[0.16em] uppercase">
                {config.storeName}
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="rounded-full p-1 text-[var(--text-secondary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="mt-5 flex flex-col gap-1 text-sm font-medium">
              {navCategories.map((cat) =>
                onSelectCategory ? (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      onSelectCategory(cat);
                      setMobileMenuOpen(false);
                      document
                        .getElementById("catalog")
                        ?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="rounded-lg px-2 py-2.5 text-left hover:bg-[var(--bg-subtle)]"
                  >
                    {cat}
                  </button>
                ) : (
                  <Link
                    key={cat}
                    href="/#catalog"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg px-2 py-2.5 hover:bg-[var(--bg-subtle)]"
                  >
                    {cat}
                  </Link>
                )
              )}
              <div className="my-2 border-t border-[var(--border-hairline)]" />
              <Link
                href="/track"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-2 py-2.5 hover:bg-[var(--bg-subtle)]"
              >
                Track Order
              </Link>
              <Link
                href="/checkout"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-2 py-2.5 hover:bg-[var(--bg-subtle)]"
              >
                Checkout
              </Link>
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center gap-2 rounded-lg px-2 py-2.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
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
    </header>
  );
}
