import {
  DEFAULT_CATEGORY_SHIPPING_RATES,
  type CategoryShippingRatesMap,
  type ZoneShippingRates,
} from "@/config/store";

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
    METRO_CITY_TOKENS.some((token) => city === token || city.includes(token))
  ) {
    return "METRO";
  }

  return "NON_METRO";
}

export function parseProductShippingOverride(
  raw?: string | null
): Partial<ZoneShippingRates> | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return null;
    const out: Partial<ZoneShippingRates> = {};
    for (const key of ["HYD", "AP_TS", "METRO", "NON_METRO"] as const) {
      const val = parsed[key];
      if (val !== undefined && val !== "" && val !== null) {
        const num = Number(val);
        if (Number.isFinite(num) && num >= 0) out[key] = num;
      }
    }
    return Object.keys(out).length > 0 ? out : null;
  } catch {
    return null;
  }
}

function resolveItemShippingRupees(params: {
  item: {
    category?: string | null;
    name?: string | null;
    shippingRatesJson?: string | null;
  };
  zone: ShippingZone;
  categoryRates: CategoryShippingRatesMap;
}): number {
  const { item, zone, categoryRates } = params;

  // 1. Per-product shipping override takes top priority if set by Admin
  const override = parseProductShippingOverride(item.shippingRatesJson);
  if (override && typeof override[zone] === "number") {
    return override[zone]!;
  }

  // 2. Otherwise use Category shipping rate from StoreSettings
  const catRaw = (item.category || "").trim();
  const catLower = catRaw.toLowerCase();
  const matchedKey =
    Object.keys(categoryRates).find((k) => k.toLowerCase() === catLower) ||
    Object.keys(DEFAULT_CATEGORY_SHIPPING_RATES).find(
      (k) => k.toLowerCase() === catLower
    );

  if (matchedKey) {
    const rates =
      categoryRates[matchedKey] || DEFAULT_CATEGORY_SHIPPING_RATES[matchedKey];
    if (rates && typeof rates[zone] === "number") {
      return rates[zone];
    }
  }

  // 3. Fallback by name/default Saree tier
  const nameLower = (item.name || "").toLowerCase();
  if (catLower.includes("blouse") || (!catLower && nameLower.includes("blouse"))) {
    return (
      categoryRates["Ready to wear blouses"]?.[zone] ??
      DEFAULT_CATEGORY_SHIPPING_RATES["Ready to wear blouses"][zone]
    );
  }
  if (catLower.includes("jewel")) {
    return (
      categoryRates["Jewellery"]?.[zone] ??
      DEFAULT_CATEGORY_SHIPPING_RATES["Jewellery"][zone]
    );
  }
  return (
    categoryRates["Sarees"]?.[zone] ??
    DEFAULT_CATEGORY_SHIPPING_RATES["Sarees"][zone]
  );
}

export function calculateShippingBreakdown(params: {
  items: Array<{
    category?: string | null;
    name?: string | null;
    pricePaise?: number;
    shippingRatesJson?: string | null;
  }>;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  categoryRates?: CategoryShippingRatesMap;
}): ShippingBreakdown {
  const zone = detectShippingZone(params);
  const zoneLabel = ZONE_LABELS[zone];
  const categoryRates = params.categoryRates || DEFAULT_CATEGORY_SHIPPING_RATES;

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

  const itemRatesRupees = chargeableItems.map((item) =>
    resolveItemShippingRupees({ item, zone, categoryRates })
  );

  const uniqueRates = Array.from(new Set(itemRatesRupees)).sort((a, b) => b - a);
  const highestRupees = uniqueRates[0] ?? 0;
  const lowestRupees = uniqueRates[uniqueRates.length - 1] ?? highestRupees;

  let shippingRupees = highestRupees;
  let ruleSummary = `${zoneLabel} (₹${highestRupees})`;

  // Combined cart with different shipping tiers: highest rate + half of lowest rate
  if (uniqueRates.length > 1) {
    const halfLowest = Math.round(lowestRupees / 2);
    shippingRupees = highestRupees + halfLowest;
    ruleSummary = `${zoneLabel}: ₹${highestRupees} + ½(₹${lowestRupees})`;
  }

  return {
    zone,
    zoneLabel,
    shippingPaise: Math.round(shippingRupees * 100),
    hasSareeTier: highestRupees >= 80,
    hasBlouseTier: lowestRupees < highestRupees,
    ruleSummary,
  };
}
