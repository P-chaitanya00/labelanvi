import { prisma } from "./prisma";

export const INITIAL_PRODUCTS = [
  {
    itemCode: "ANV-101",
    name: "Kadhwa Banarasi Silk Saree — Crimson",
    slug: "kadhwa-banarasi-silk-saree-crimson",
    description:
      "Handwoven Katan Banarasi silk saree finished with antique zari kadhwa borders and matching unstitched blouse piece. Ideal for weddings and festive evenings.",
    category: "Sarees",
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
    mrpPaise: 399900,
    pricePaise: 279900,
    gstRate: 5,
    stock: 14,
    imageUrl: "/products/anv-103.jpg",
  },
  {
    itemCode: "ANV-104",
    name: "Indigo Zari Yoke Anarkali Kurta Set",
    slug: "indigo-zari-yoke-anarkali-kurta-set",
    description:
      "Floor-sweeping cotton-silk flared Anarkali paired with tapered churidar trousers and an organza dupatta.",
    category: "Anarkalis",
    mrpPaise: 549900,
    pricePaise: 389900,
    gstRate: 12,
    stock: 19,
    imageUrl: "/products/anv-104.jpg",
  },
  {
    itemCode: "ANV-105",
    name: "Emerald Silk-Blend Straight Kurta Set",
    slug: "emerald-silk-blend-straight-kurta-set",
    description:
      "Three-piece festive kurta set with antique gold placket embroidery, straight palazzos, and woven chanderi dupatta.",
    category: "Kurta Sets",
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
    mrpPaise: 429900,
    pricePaise: 299900,
    gstRate: 5,
    stock: 15,
    imageUrl: "/products/anv-106.jpg",
  },
  {
    itemCode: "ANV-107",
    name: "Kora Zari Border Silk Dupatta — Espresso",
    slug: "kora-zari-border-silk-dupatta-espresso",
    description:
      "Handloom mulberry silk dupatta framed with broad temple zari borders to elevate solid kurtas and sarees.",
    category: "Dupattas",
    mrpPaise: 219900,
    pricePaise: 149900,
    gstRate: 5,
    stock: 34,
    imageUrl: "/products/anv-107.jpg",
  },
  {
    itemCode: "ANV-108",
    name: "Wine Embroidered Festive Lehenga Set",
    slug: "wine-embroidered-festive-lehenga-set",
    description:
      "Regal silk-blend flared lehenga skirt paired with a structured blouse and sheer zari-bordered dupatta.",
    category: "Festive Wear",
    mrpPaise: 899900,
    pricePaise: 649900,
    gstRate: 12,
    stock: 8,
    imageUrl: "/products/anv-108.jpg",
  },
];

let seeded = false;

export async function ensureSeeded() {
  if (seeded) return;
  const count = await prisma.product.count();
  const legacyItem = await prisma.product.findUnique({
    where: { itemCode: "ANV-101" },
  });

  if (
    count === 0 ||
    legacyItem?.name === "Kora Handloom Linen Overshirt" ||
    legacyItem?.imageUrl.endsWith(".svg")
  ) {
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
