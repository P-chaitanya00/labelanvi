export function parseExtraImages(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((u): u is string => typeof u === "string" && u.trim().length > 0)
      .slice(0, 3);
  } catch {
    return [];
  }
}

export function getAllProductImages(product: {
  imageUrl: string;
  extraImagesJson?: string | null;
}): string[] {
  const extra = parseExtraImages(product.extraImagesJson);
  const all = [product.imageUrl, ...extra].filter(
    (u, idx, arr) => Boolean(u && u.trim()) && arr.indexOf(u) === idx
  );
  return all.slice(0, 4);
}
