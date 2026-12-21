import { prisma } from "./prisma";

export const INITIAL_PRODUCTS = [
  {
    itemCode: "ANV-101",
    name: "Kadhwa Banarasi Silk Saree — Crimson",
    slug: "kadhwa-banarasi-silk-saree-crimson",
    description:
      "Handwoven Katan Banarasi silk saree finished with antique zari kadhwa borders and matching unstitched blouse piece. Ideal for weddings and festive evenings.",
    category: "Sarees",
    subCategory: "Benaras",
    blouseType: "With Blouse",
    stitchingType: "Unstitched",
    mrpPaise: 649900,
    pricePaise: 489900,
    gstRate: 5,
    stock: 16,
    imageUrl: "/products/anv-101.jpg",
  },
  {
    itemCode: "ANV-102",
    name: "Chanderi Zari Tissue Saree — Champagne",
    slug: "chanderi-zari-tissue-saree-champagne",
    description:
      "Featherlight Chanderi silk-cotton tissue saree woven with subtle golden zari selvedge and classic pallu tassels.",
    category: "Sarees",
    subCategory: "Chanderi silk",
    blouseType: "With Blouse",
    stitchingType: "Unstitched",
    mrpPaise: 459900,
    pricePaise: 329900,
    gstRate: 5,
    stock: 22,
    imageUrl: "/products/anv-102.jpg",
  },
  {
    itemCode: "ANV-103",
    name: "Hand-Painted Organza Saree — Rosewater",
    slug: "hand-painted-organza-saree-rosewater",
    description:
      "Sheer silk-organza drape accented with delicate floral motifs and scalloped gota patti edging.",
    category: "Sarees",
    subCategory: "Fancy",
    blouseType: "With Blouse",
    stitchingType: "Unstitched",
    mrpPaise: 399900,
    pricePaise: 279900,
    gstRate: 5,
    stock: 14,
    imageUrl: "/products/anv-103.jpg",
  },
  {
    itemCode: "ANV-104",
    name: "Indigo Zari Unstitched Dress Material",
    slug: "indigo-zari-unstitched-dress-material",
    description:
      "Unstitched cotton-silk dress material featuring intricate zari yoke detailing, matching bottom fabric, and an organza dupatta.",
    category: "Dress materials",
    subCategory: "Chandeti silk",
    pieceType: "3 Piece",
    pantAvailable: true,
    pantPricePaise: 49900,
    mrpPaise: 549900,
    pricePaise: 389900,
    gstRate: 12,
    stock: 19,
    imageUrl: "/products/anv-104.jpg",
  },
  {
    itemCode: "ANV-105",
    name: "Emerald Silk-Blend Dress Material Set",
    slug: "emerald-silk-blend-dress-material-set",
    description:
      "Three-piece unstitched festive dress material with antique gold placket embroidery, bottom fabric, and woven chanderi dupatta.",
    category: "Dress materials",
    subCategory: "Maheswari silk",
    pieceType: "3 Piece",
    pantAvailable: true,
    pantPricePaise: 45000,
    mrpPaise: 369900,
    pricePaise: 249900,
    gstRate: 12,
    stock: 28,
    imageUrl: "/products/anv-105.jpg",
  },
  {
    itemCode: "ANV-106",
    name: "Jaipur Bandhani Georgette Saree — Rust",
    slug: "jaipur-bandhani-georgette-saree-rust",
    description:
      "Pure viscose georgette saree hand-tied in traditional Jaipur bandhani dots with zari pallu detailing.",
    category: "Sarees",
    subCategory: "Fancy",
    blouseType: "With Blouse",
    stitchingType: "Unstitched",
    mrpPaise: 429900,
    pricePaise: 299900,
    gstRate: 5,
    stock: 15,
    imageUrl: "/products/anv-106.jpg",
  },
  {
    itemCode: "ANV-107",
    name: "Kora Zari Silk Dress Material — Espresso",
    slug: "kora-zari-silk-dress-material-espresso",
    description:
      "Handloom mulberry silk dress material paired with a broad temple zari-bordered dupatta.",
    category: "Dress materials",
    mrpPaise: 219900,
    pricePaise: 149900,
    gstRate: 5,
    stock: 34,
    imageUrl: "/products/anv-107.jpg",
  },
  {
    itemCode: "ANV-108",
    name: "Wine Embroidered Ready-to-Wear Blouse",
    slug: "wine-embroidered-ready-to-wear-blouse",
    description:
      "Tailored silk-blend padded ready-to-wear blouse with antique zari embroidery and adjustable back hooks.",
    category: "Ready to wear blouses",
    mrpPaise: 299900,
    pricePaise: 199900,
    gstRate: 12,
    stock: 18,
    imageUrl: "/products/anv-108.jpg",
  },
];

let seeded = false;

export async function ensureSeeded() {
  if (seeded) return;
  const count = await prisma.product.count();
  if (count === 0) {
    for (const item of INITIAL_PRODUCTS) {
      await prisma.product.upsert({
        where: { itemCode: item.itemCode },
        update: item,
        create: item,
      });
    }
  }
  seeded = true;
}
