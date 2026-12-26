import { Suspense } from "react";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
import {
  Cormorant_Garamond,
  JetBrains_Mono,
  Playfair_Display,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/components/CartProvider";
import { WishlistProvider } from "@/components/WishlistProvider";
import { CustomerAuthProvider } from "@/components/CustomerAuthProvider";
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

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-playfair",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  try {
    const cfg = await getStoreConfig();
    return {
      title: `${cfg.storeName} — Direct Billbook Code Lookup & Storefront`,
      description: cfg.tagline,
    };
  } catch {
    return {
      title: `${DEFAULT_STORE_CONFIG.storeName} — Direct Billbook Code Lookup & Storefront`,
      description: DEFAULT_STORE_CONFIG.tagline,
    };
  }
}

async function ConfiguredProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  const config = await getStoreConfig();
  return (
    <StoreConfigProvider config={config}>
      <CustomerAuthProvider>
        <WishlistProvider>
          <CartProvider>{children}</CartProvider>
        </WishlistProvider>
      </CustomerAuthProvider>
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
      className={`${plusJakarta.variable} ${cormorant.variable} ${playfair.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen antialiased">
        <Suspense
          fallback={
            <StoreConfigProvider config={DEFAULT_STORE_CONFIG}>
              <CustomerAuthProvider>
                <WishlistProvider>
                  <CartProvider>{children}</CartProvider>
                </WishlistProvider>
              </CustomerAuthProvider>
            </StoreConfigProvider>
          }
        >
          <ConfiguredProviders>{children}</ConfiguredProviders>
        </Suspense>
      </body>
    </html>
  );
}
