import crypto from "crypto";
import { prisma } from "./prisma";

let ensured = false;

export interface SavedCustomerAddress {
  id: string;
  recipientName: string;
  phone: string;
  shippingAddress: string;
  city: string;
  country?: string;
  state: string;
  pincode: string;
  createdAt: string;
}

export async function ensureCustomerColumns() {
  if (ensured) return;
  try {
    await prisma.$queryRawUnsafe(
      `SELECT "addressesJson" FROM "CustomerUser" LIMIT 1`
    );
    ensured = true;
  } catch {
    try {
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "CustomerUser" ADD COLUMN IF NOT EXISTS "addressesJson" TEXT NOT NULL DEFAULT '[]'`
      );
      ensured = true;
    } catch (e) {
      console.warn("ensureCustomerColumns warning:", e);
    }
  }
}

export function parseSavedAddresses(
  raw: string | null | undefined
): SavedCustomerAddress[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedCustomerAddress[]) : [];
  } catch {
    return [];
  }
}

export async function saveAddressForCustomer(
  customerId: string,
  addr: Omit<SavedCustomerAddress, "id" | "createdAt">
): Promise<{ address: SavedCustomerAddress; addresses: SavedCustomerAddress[] }> {
  await ensureCustomerColumns();
  const customer = await prisma.customerUser.findUnique({
    where: { id: customerId },
    select: { addressesJson: true },
  });

  const existing = parseSavedAddresses(customer?.addressesJson);
  const normStreet = addr.shippingAddress.trim().toLowerCase();
  const normPin = addr.pincode.trim();
  const normPhone = addr.phone.trim();

  const match = existing.find(
    (a) =>
      a.phone.trim() === normPhone &&
      a.pincode.trim() === normPin &&
      a.shippingAddress.trim().toLowerCase() === normStreet
  );

  if (match) {
    return { address: match, addresses: existing };
  }

  const newAddr: SavedCustomerAddress = {
    id: crypto.randomUUID(),
    recipientName: addr.recipientName.trim(),
    phone: normPhone,
    shippingAddress: addr.shippingAddress.trim(),
    city: addr.city.trim(),
    country: addr.country?.trim() || "India",
    state: addr.state.trim(),
    pincode: normPin,
    createdAt: new Date().toISOString(),
  };

  const updated = [newAddr, ...existing].slice(0, 15);
  await prisma.customerUser.update({
    where: { id: customerId },
    data: { addressesJson: JSON.stringify(updated) },
  });

  return { address: newAddr, addresses: updated };
}
