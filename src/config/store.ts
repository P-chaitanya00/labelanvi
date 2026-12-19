export interface StoreConfig {
  storeName: string;
  tagline: string;
  announcementText: string;
  heroTitle: string;
  heroHighlight: string;
  heroSubtitle: string;
  heroImageUrl: string;
  heroItemCode: string;
  heroItemLabel: string;
  navCategories: string[];
  sampleCodes: string[];
  primaryColor: string;
  accentColor: string;
  bannerBgColor: string;
  freeShippingPaise: number;
  standardShippingPaise: number;
  ownerEmail: string;
  supportPhone: string;
  gstin: string;
}

export const DEFAULT_STORE_CONFIG: StoreConfig = {
  storeName: process.env.STORE_NAME || "Label Anvi",
  tagline: "Indian Ethnic Wear & Direct Billbook Code Lookup.",
  announcementText:
    "Complimentary Pan-India Shipping Above ₹999 · Instant Billbook Code Lookup",
  heroTitle: "The Heritage Saree &",
  heroHighlight: "Festive Edit",
  heroSubtitle:
    "Handwoven Banarasi silks, Chanderi drapes, and festive ensembles — or enter any unique billbook code for instant availability and verified GST dispatch.",
  heroImageUrl: "/products/anv-101.jpg",
  heroItemCode: "ANV-101",
  heroItemLabel: "Kadhwa Silk Saree — Crimson",
  navCategories: ["Sarees", "Kurta Sets", "Anarkalis", "Festive Wear"],
  sampleCodes: ["ANV-101", "ANV-102", "ANV-104", "ANV-108"],
  primaryColor: "#B68A35",
  accentColor: "#B68A35",
  bannerBgColor: "#FAF7F0",
  freeShippingPaise: 99900,
  standardShippingPaise: 9900,
  ownerEmail: process.env.OWNER_EMAIL || "owner@anvi.in",
  supportPhone: "",
  gstin: "",
};
