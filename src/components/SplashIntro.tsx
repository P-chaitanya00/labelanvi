"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";

export function SplashIntro() {
  const [visible, setVisible] = useState(true);
  const overlayRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setVisible(false);
      return;
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => setVisible(false),
      });

      tl.fromTo(
        logoRef.current,
        { opacity: 0, scale: 0.92 },
        { opacity: 1, scale: 1, duration: 0.5, ease: "power3.out" }
      )
        .to(logoRef.current, {
          opacity: 1,
          scale: 1,
          duration: 0.55,
        })
        .to(overlayRef.current, {
          opacity: 0,
          duration: 0.4,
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
        className="h-auto w-40 object-contain sm:w-52"
      />
    </div>
  );
}
