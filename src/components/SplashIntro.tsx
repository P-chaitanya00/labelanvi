"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";

declare global {
  interface Window {
    __anviSplashShown?: boolean;
  }
}

export function SplashIntro() {
  const [visible, setVisible] = useState(true);
  const overlayRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (
      window.__anviSplashShown ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const id = requestAnimationFrame(() => setVisible(false));
      return () => cancelAnimationFrame(id);
    }

    window.__anviSplashShown = true;
    if (!overlayRef.current || !logoRef.current) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => setVisible(false),
      });

      tl.fromTo(
        logoRef.current,
        { opacity: 0, scale: 0.9 },
        { opacity: 1, scale: 1, duration: 0.35, ease: "power3.out" }
      )
        .to(logoRef.current, {
          opacity: 1,
          duration: 0.45,
        })
        .to(overlayRef.current, {
          opacity: 0,
          duration: 0.3,
          ease: "power2.inOut",
        });
    }, overlayRef);

    return () => ctx.revert();
  }, []);

  if (!visible) return null;

  return (
    <div
      ref={overlayRef}
      aria-hidden="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-canvas)]"
    >
      <img
        ref={logoRef}
        src="/brand/label-anvi-logo-green.png"
        alt="Label Anvi"
        className="h-auto w-24 object-contain sm:w-32"
      />
    </div>
  );
}
