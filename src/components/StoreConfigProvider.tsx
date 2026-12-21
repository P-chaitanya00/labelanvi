"use client";

import React, { createContext, useContext } from "react";
import { DEFAULT_STORE_CONFIG, type StoreConfig } from "@/config/store";

const StoreConfigContext = createContext<StoreConfig>(DEFAULT_STORE_CONFIG);

const BRAND_FONT_MAP: Record<string, string> = {
  playfair: "var(--font-playfair), Georgia, serif",
  cormorant: "var(--font-cormorant), Georgia, serif",
  jakarta: "var(--font-plus-jakarta), sans-serif",
  georgia: 'Georgia, "Times New Roman", serif',
  mono: "var(--font-jetbrains), ui-monospace, monospace",
};

export function StoreConfigProvider({
  config,
  children,
}: {
  config: StoreConfig;
  children: React.ReactNode;
}) {
  const resolvedBrandFont =
    BRAND_FONT_MAP[config.brandFont] || BRAND_FONT_MAP.playfair;

  const themeStyle = {
    "--accent-primary": config.primaryColor,
    "--bg-dark": config.primaryColor,
    "--accent-gold": config.accentColor,
    "--bg-banner": config.bannerBgColor,
    "--font-brand": resolvedBrandFont,
  } as React.CSSProperties;

  return (
    <StoreConfigContext.Provider value={config}>
      <div style={themeStyle}>{children}</div>
    </StoreConfigContext.Provider>
  );
}

export function useStoreConfig(): StoreConfig {
  return useContext(StoreConfigContext);
}
