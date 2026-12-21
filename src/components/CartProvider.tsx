"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

export interface CartItem {
  productId: string;
  itemCode: string;
  name: string;
  pricePaise: number;
  mrpPaise: number;
  gstRate: number;
  stock: number;
  imageUrl: string;
  quantity: number;
  includePant?: boolean;
}

interface CartContextValue {
  items: CartItem[];
  totalCount: number;
  subtotalPaise: number;
  isDrawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  addItem: (item: Omit<CartItem, "quantity">, qty?: number) => void;
  updateQuantity: (
    productId: string,
    quantity: number,
    includePant?: boolean
  ) => void;
  removeItem: (productId: string, includePant?: boolean) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "anvi_cart_v1";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isDrawerOpen, setDrawerOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as CartItem[];
          if (Array.isArray(parsed)) setItems(parsed);
        }
      } catch {
        // Ignore malformed localStorage
      } finally {
        setHydrated(true);
      }
    });
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items, hydrated]);

  const addItem = (newItem: Omit<CartItem, "quantity">, qty = 1) => {
    setItems((prev) => {
      const existing = prev.find(
        (i) =>
          i.productId === newItem.productId &&
          Boolean(i.includePant) === Boolean(newItem.includePant)
      );
      if (existing) {
        const nextQty = Math.min(newItem.stock, existing.quantity + qty);
        return prev.map((i) =>
          i.productId === newItem.productId &&
          Boolean(i.includePant) === Boolean(newItem.includePant)
            ? { ...i, quantity: nextQty }
            : i
        );
      }
      return [...prev, { ...newItem, quantity: Math.min(newItem.stock, qty) }];
    });
    setDrawerOpen(true);
  };

  const updateQuantity = (
    productId: string,
    quantity: number,
    includePant?: boolean
  ) => {
    const matches = (i: CartItem) =>
      i.productId === productId &&
      (includePant === undefined || Boolean(i.includePant) === includePant);
    if (quantity <= 0) {
      setItems((prev) => prev.filter((i) => !matches(i)));
      return;
    }
    setItems((prev) =>
      prev.map((i) =>
        matches(i) ? { ...i, quantity: Math.min(i.stock, quantity) } : i
      )
    );
  };

  const removeItem = (productId: string, includePant?: boolean) => {
    setItems((prev) =>
      prev.filter(
        (i) =>
          !(
            i.productId === productId &&
            (includePant === undefined || Boolean(i.includePant) === includePant)
          )
      )
    );
  };

  const clearCart = () => setItems([]);

  const value = useMemo<CartContextValue>(() => {
    const totalCount = items.reduce((sum, i) => sum + i.quantity, 0);
    const subtotalPaise = items.reduce(
      (sum, i) => sum + i.pricePaise * i.quantity,
      0
    );
    return {
      items,
      totalCount,
      subtotalPaise,
      isDrawerOpen,
      setDrawerOpen,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    };
  }, [items, isDrawerOpen]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
