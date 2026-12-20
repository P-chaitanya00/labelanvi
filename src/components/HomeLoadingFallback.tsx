"use client";

import { useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};

export function HomeLoadingFallback() {
  const showLogo = useSyncExternalStore(
    emptySubscribe,
    () => typeof window !== "undefined" && !window.__anviSplashShown,
    () => false
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)]">
      {showLogo && (
        <img
          src="/brand/label-anvi-logo-green.png"
          alt="Label Anvi"
          className="h-auto w-24 object-contain sm:w-32"
        />
      )}
    </div>
  );
}
