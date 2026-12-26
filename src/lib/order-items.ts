export interface OrderLineItem {
  id: string;
  productId: string;
  itemCode: string;
  productName: string;
  unitPricePaise: number;
  gstRate: number;
  quantity: number;
  lineTotalPaise: number;
}

export function parseOrderItems(itemsJson: string | null | undefined): OrderLineItem[] {
  if (!itemsJson) return [];
  try {
    const parsed = JSON.parse(itemsJson);
    return Array.isArray(parsed) ? (parsed as OrderLineItem[]) : [];
  } catch {
    return [];
  }
}
