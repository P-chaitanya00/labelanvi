import { Suspense } from "react";
import type { Metadata } from "next";
import {
  Cormorant_Garamond,
  Italiana,
  JetBrains_Mono,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/components/CartProvider";
import { StoreConfigProvider } from "@/components/StoreConfigProvider";
import { getStoreConfig } from "@/lib/store-config";
import { DEFAULT_STORE_CONFIG } from "@/config/store";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const italiana = Italiana({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-italiana",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await getStoreConfig();
  return {
    title: `${cfg.storeName} — Direct Billbook Code Lookup & Storefront`,
    description: cfg.tagline,
  };
}

async function ConfiguredProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  const config = await getStoreConfig();
  return (
    <StoreConfigProvider config={config}>
      <CartProvider>{children}</CartProvider>
    </StoreConfigProvider>
  );
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${cormorant.variable} ${italiana.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen antialiased">
        <Suspense
          fallback={
            <StoreConfigProvider config={DEFAULT_STORE_CONFIG}>
              <CartProvider>{children}</CartProvider>
            </StoreConfigProvider>
          }
        >
          <ConfiguredProviders>{children}</ConfiguredProviders>
        </Suspense>
      </body>
    </html>
  );
}
