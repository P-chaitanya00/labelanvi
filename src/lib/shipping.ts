export type ShippingZone = "HYD" | "AP_TS" | "METRO" | "NON_METRO";

export interface ShippingBreakdown {
  zone: ShippingZone;
  zoneLabel: string;
  shippingPaise: number;
  hasSareeTier: boolean;
  hasBlouseTier: boolean;
  ruleSummary: string;
}

const METRO_CITY_TOKENS = [
  "delhi",
  "new delhi",
  "ncr",
  "gurgaon",
  "gurugram",
  "noida",
  "greater noida",
  "faridabad",
  "ghaziabad",
  "mumbai",
  "navi mumbai",
  "thane",
  "bengaluru",
  "bangalore",
  "chennai",
  "madras",
  "kolkata",
  "calcutta",
  "pune",
  "ahmedabad",
];

const SAREE_RATES_PAISE: Record<ShippingZone, number> = {
  HYD: 8000,
  AP_TS: 10000,
  METRO: 12000,
  NON_METRO: 14000,
};

const BLOUSE_RATES_PAISE: Record<ShippingZone, number> = {
  HYD: 7000,
  AP_TS: 8000,
  METRO: 10000,
  NON_METRO: 12000,
};

const ZONE_LABELS: Record<ShippingZone, string> = {
  HYD: "Hyderabad",
  AP_TS: "AP & Telangana",
  METRO: "Metro City",
  NON_METRO: "Non-Metro (Rest of India)",
};

export function detectShippingZone(params: {
  city?: string | null;
  state?: string | null;
  country?: string | null;
}): ShippingZone {
  const city = (params.city || "").trim().toLowerCase();
  const state = (params.state || "").trim().toLowerCase();

  if (
    city.includes("hyderabad") ||
    city.includes("secunderabad") ||
    city.includes("cyberabad") ||
    city === "hyd"
  ) {
    return "HYD";
  }

  if (
    state === "telangana" ||
    state === "andhra pradesh" ||
    state === "ts" ||
    state === "ap"
  ) {
    return "AP_TS";
  }

  if (
    METRO_CITY_TOKENS.some(
      (token) => city === token || city.includes(token)
    )
  ) {
    return "METRO";
  }

  return "NON_METRO";
}

function isBlouseItem(item: {
  category?: string | null;
  name?: string | null;
}): boolean {
  const cat = (item.category || "").toLowerCase();
  const name = (item.name || "").toLowerCase();
  if (cat.includes("blouse")) return true;
  if (!cat && name.includes("blouse")) return true;
  return false;
}

export function calculateShippingBreakdown(params: {
  items: Array<{
    category?: string | null;
    name?: string | null;
    pricePaise?: number;
  }>;
  city?: string | null;
  state?: string | null;
  country?: string | null;
}): ShippingBreakdown {
  const zone = detectShippingZone(params);
  const zoneLabel = ZONE_LABELS[zone];

  if (!params.items || params.items.length === 0) {
    return {
      zone,
      zoneLabel,
      shippingPaise: 0,
      hasSareeTier: false,
      hasBlouseTier: false,
      ruleSummary: "",
    };
  }

  // Products priced under ₹10 (1000 paise) carry zero shipping charges
  const chargeableItems = params.items.filter(
    (item) => typeof item.pricePaise !== "number" || item.pricePaise >= 1000
  );

  if (chargeableItems.length === 0) {
    return {
      zone,
      zoneLabel,
      shippingPaise: 0,
      hasSareeTier: false,
      hasBlouseTier: false,
      ruleSummary: "Free shipping (items under ₹10)",
    };
  }

  let hasBlouseTier = false;
  let hasSareeTier = false;

  for (const item of chargeableItems) {
    if (isBlouseItem(item)) {
      hasBlouseTier = true;
    } else {
      hasSareeTier = true;
    }
  }

  const sareeRate = SAREE_RATES_PAISE[zone];
  const blouseRate = BLOUSE_RATES_PAISE[zone];

  if (hasSareeTier && hasBlouseTier) {
    const highest = Math.max(sareeRate, blouseRate);
    const lowest = Math.min(sareeRate, blouseRate);
    const shippingPaise = highest + Math.round(lowest / 2);
    return {
      zone,
      zoneLabel,
      shippingPaise,
      hasSareeTier,
      hasBlouseTier,
      ruleSummary: `${zoneLabel}: Saree ₹${highest / 100} + ½ Blouse ₹${Math.round(lowest / 200)}`,
    };
  }

  if (hasBlouseTier) {
    return {
      zone,
      zoneLabel,
      shippingPaise: blouseRate,
      hasSareeTier,
      hasBlouseTier,
      ruleSummary: `${zoneLabel} (Blouse rate)`,
    };
  }

  return {
    zone,
    zoneLabel,
    shippingPaise: sareeRate,
    hasSareeTier,
    hasBlouseTier,
    ruleSummary: `${zoneLabel} (Saree rate)`,
  };
}
