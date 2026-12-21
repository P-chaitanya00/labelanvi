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

export type SareeSubCategory = (typeof SAREE_SUBCATEGORIES)[number];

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
