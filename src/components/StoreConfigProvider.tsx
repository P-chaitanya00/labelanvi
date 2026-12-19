"use client";

import React, { createContext, useContext } from "react";
import { DEFAULT_STORE_CONFIG, type StoreConfig } from "@/config/store";

const StoreConfigContext = createContext<StoreConfig>(DEFAULT_STORE_CONFIG);

export function StoreConfigProvider({
  config,
  children,
}: {
  config: StoreConfig;
  children: React.ReactNode;
}) {
  const themeStyle = {
    "--accent-primary": config.primaryColor,
    "--accent-gold": config.accentColor,
    "--bg-banner": config.bannerBgColor,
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
