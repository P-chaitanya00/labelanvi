export interface StoreConfig {
  storeName: string;
  brandFont: string;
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
  aboutUsText: string;
  fabricCareText: string;
  termsText: string;
}

export const DEFAULT_STORE_CONFIG: StoreConfig = {
  storeName: process.env.STORE_NAME || "Label Anvi",
  brandFont: "playfair",
  tagline: "Indian Ethnic Wear & Direct Billbook Code Lookup.",
  announcementText: "",
  heroTitle: "Timeless Weaves,",
  heroHighlight: "Crafted for You.",
  heroSubtitle:
    "Handwoven Banarasi silks, Chanderi drapes, and festive ensembles — or enter any unique billbook code for instant availability and verified GST dispatch.",
  heroImageUrl: "/products/anv-101.jpg",
  heroItemCode: "ANV-101",
  heroItemLabel: "Kadhwa Silk Saree — Crimson",
  navCategories: ["Sarees", "Dress materials", "Ready to wear blouses"],
  sampleCodes: ["ANV-101", "ANV-102", "ANV-104", "ANV-108"],
  primaryColor: "#064424",
  accentColor: "#C9982E",
  bannerBgColor: "#FBF9F4",
  freeShippingPaise: 99900,
  standardShippingPaise: 9900,
  ownerEmail: process.env.OWNER_EMAIL || "labelanvistudio@gmail.com",
  supportPhone: "9949178565",
  gstin: "",
  aboutUsText:
    "Label Anvi celebrates timeless Indian craftsmanship — bringing together handwoven Kanchi pattu, Banarasi, Chanderi, Ikkath, and heritage ethnic ensembles curated for modern wardrobes. Every piece is quality-checked and backed by direct billbook verification and pan-India insured dispatch.",
  fabricCareText:
    "• Pure Silk & Zari Weaves (Kanchi, Banaras, Katan, Mulberry): Dry clean only. Store folded in breathable muslin/cotton cloth away from direct sunlight and moisture.\n• Handloom Cotton, Kota & Chanderi: Gentle cold hand wash separately with mild detergent, or dry clean for zari borders. Dry in shade.\n• Ironing: Steam or iron on low heat from the reverse side using a protective cotton cloth over zari work.",
  termsText:
    "All prices listed on Label Anvi are inclusive of applicable GST. Orders are confirmed once payment is verified. Custom-stitched blouses, tailored pieces, and altered sarees are made to order and are non-returnable unless damaged in transit. Please record an unboxing video within 48 hours of delivery for any transit claims.",
};
