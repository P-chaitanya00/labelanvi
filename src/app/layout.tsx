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
  let storeName = DEFAULT_STORE_CONFIG.storeName;
  let description =
    "Handwoven Banarasi silks, Kanchi pattu, Chanderi sarees, unstitched dress materials, and ready-to-wear blouses from Label Anvi, Kondapur, Hyderabad.";
  try {
    const cfg = await getStoreConfig();
    storeName = cfg.storeName;
    if (cfg.heroSubtitle) description = cfg.heroSubtitle;
  } catch {
    // Fallback to defaults
  }

  return {
    metadataBase: new URL("https://labelanvi.com"),
    title: {
      default: `${storeName} — Handwoven Sarees, Dress Materials & Ethnic Wear`,
      template: `%s | ${storeName}`,
    },
    description,
    keywords: [
      "Label Anvi",
      "Banarasi Silk Sarees",
      "Kanchi Pattu Sarees",
      "Chanderi Sarees",
      "Dress Materials",
      "Ready to Wear Blouses",
      "Indian Ethnic Wear Hyderabad",
      "Kondapur Saree Boutique",
    ],
    openGraph: {
      type: "website",
      locale: "en_IN",
      url: "https://labelanvi.com",
      siteName: storeName,
      title: `${storeName} — Handwoven Sarees & Indian Ethnic Wear`,
      description,
      images: [
        {
          url: "/brand/label-anvi-logo-gold.png",
          width: 800,
          height: 800,
          alt: `${storeName} Logo`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${storeName} — Handwoven Sarees & Ethnic Wear`,
      description,
    },
    robots: {
      index: true,
      follow: true,
    },
    alternates: {
      canonical: "https://labelanvi.com",
    },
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
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "ClothingStore",
              name: "Label Anvi",
              url: "https://labelanvi.com",
              telephone: "+919949178565",
              email: "labelanvistudio@gmail.com",
              address: {
                "@type": "PostalAddress",
                streetAddress:
                  "1st Floor, Seshadri Marg, opposite Ratnadeep Supermarket, Kondapur, Raghavendra Colony",
                addressLocality: "Hyderabad",
                addressRegion: "Telangana",
                postalCode: "500084",
                addressCountry: "IN",
              },
              priceRange: "₹₹",
            }),
          }}
        />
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
