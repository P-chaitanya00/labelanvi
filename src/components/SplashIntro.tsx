"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";

export function SplashIntro() {
  const [visible, setVisible] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      sessionStorage.getItem("anvi_intro_seen") === "1"
    ) {
      return;
    }

    sessionStorage.setItem("anvi_intro_seen", "1");
    setVisible(true);

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => setVisible(false),
      });

      tl.fromTo(
        logoRef.current,
        { opacity: 0, scale: 0.94 },
        { opacity: 1, scale: 1, duration: 0.28, ease: "power3.out" }
      )
        .to(logoRef.current, {
          opacity: 1,
          duration: 0.25,
        })
        .to(overlayRef.current, {
          opacity: 0,
          duration: 0.25,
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
