"use client";

import { Navbar } from "@/components/Navbar";
import { CartDrawer } from "@/components/CartDrawer";
import { BackButton } from "@/components/BackButton";
import { useStoreConfig } from "@/components/StoreConfigProvider";

export default function AboutPage() {
  const config = useStoreConfig();

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Navbar />
      <CartDrawer />

      <main className="mx-auto max-w-4xl px-5 py-10 sm:px-8">
        <BackButton label={`Back to ${config.storeName}`} />

        <h1 className="mt-4 font-serif text-3xl font-semibold sm:text-4xl">
          About Us
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          The story and craft behind {config.storeName}.
        </p>

        <section className="mt-8 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
          <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            {config.aboutUsText}
          </p>
        </section>
      </main>
    </div>
  );
}
