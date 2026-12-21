export const SAREE_SUBCATEGORIES = [
  "Kanchi pattu",
  "Ikkath silk",
  "Venkatagiri",
  "Pure Tusser silk",
  "Chanderi silk",
  "Mulberry silk",
  "Benaras",
  "Benaras tissue",
  "Katan",
  "Fancy",
  "Maheswari silk",
] as const;

export const DRESS_MATERIAL_SUBCATEGORIES = [
  "Maheswari silk",
  "Chandeti silk",
  "Cotton kota",
  "Ajrak",
  "Silk kota",
  "Jamdhani maslin",
  "Jamdhani chanderi",
] as const;

export type SareeSubCategory = (typeof SAREE_SUBCATEGORIES)[number];
export type DressMaterialSubCategory =
  (typeof DRESS_MATERIAL_SUBCATEGORIES)[number];

export function getSubCategoriesForCategory(category: string): readonly string[] {
  const norm = category.trim().toLowerCase();
  if (norm === "sarees") return SAREE_SUBCATEGORIES;
  if (norm === "dress materials") return DRESS_MATERIAL_SUBCATEGORIES;
  return [];
}

/**
 * Auto-detects the closest Saree sub-section from an explicit value,
 * product name, or description so owner uploads are categorized accurately.
 */
export function detectSareeSubCategory(
  name: string,
  description = "",
  explicit = ""
): string {
  const cleanExplicit = explicit.trim();
  if (cleanExplicit) {
    const exact = SAREE_SUBCATEGORIES.find(
      (s) => s.toLowerCase() === cleanExplicit.toLowerCase()
    );
    if (exact) return exact;
  }

  const hay = `${cleanExplicit} ${name} ${description}`.toLowerCase();

  if (/(benaras\s*tissue|banaras\s*tissue|banarasi\s*tissue)/.test(hay)) {
    return "Benaras tissue";
  }
  if (/(kanchi|kanchipuram|kanjeevaram)/.test(hay)) {
    return "Kanchi pattu";
  }
  if (/(ikkat|ikkath|pochampally)/.test(hay)) {
    return "Ikkath silk";
  }
  if (/venkatagiri/.test(hay)) {
    return "Venkatagiri";
  }
  if (/(tusser|tussar|tasar)/.test(hay)) {
    return "Pure Tusser silk";
  }
  if (/chanderi/.test(hay)) {
    return "Chanderi silk";
  }
  if (/mulberry/.test(hay)) {
    return "Mulberry silk";
  }
  if (/katan/.test(hay)) {
    return "Katan";
  }
  if (/(benaras|banaras|banarasi)/.test(hay)) {
    return "Benaras";
  }
  if (/(maheswari|maheshwari)/.test(hay)) {
    return "Maheswari silk";
  }
  if (/fancy/.test(hay)) {
    return "Fancy";
  }

  return "";
}

/**
 * Auto-detects the closest Dress Material sub-section from an explicit value,
 * product name, or description.
 */
export function detectDressMaterialSubCategory(
  name: string,
  description = "",
  explicit = ""
): string {
  const cleanExplicit = explicit.trim();
  if (cleanExplicit) {
    const exact = DRESS_MATERIAL_SUBCATEGORIES.find(
      (s) => s.toLowerCase() === cleanExplicit.toLowerCase()
    );
    if (exact) return exact;
  }

  const hay = `${cleanExplicit} ${name} ${description}`.toLowerCase();

  if (/(jamdhani\s*chanderi|jamdani\s*chanderi|jamdhani\s*chandeti)/.test(hay)) {
    return "Jamdhani chanderi";
  }
  if (/(jamdhani\s*maslin|jamdani\s*maslin|jamdhani\s*muslin|jamdani\s*muslin)/.test(hay)) {
    return "Jamdhani maslin";
  }
  if (/silk\s*kota/.test(hay)) {
    return "Silk kota";
  }
  if (/cotton\s*kota/.test(hay)) {
    return "Cotton kota";
  }
  if (/(ajrak|ajrakh)/.test(hay)) {
    return "Ajrak";
  }
  if (/(maheswari|maheshwari)/.test(hay)) {
    return "Maheswari silk";
  }
  if (/(chandeti|chanderi)/.test(hay)) {
    return "Chandeti silk";
  }

  return "";
}

export function detectSubCategory(
  category: string,
  name: string,
  description = "",
  explicit = ""
): string {
  const norm = category.trim().toLowerCase();
  if (norm === "sarees") {
    return detectSareeSubCategory(name, description, explicit);
  }
  if (norm === "dress materials") {
    return detectDressMaterialSubCategory(name, description, explicit);
  }
  return "";
}
