"use client";

import { useEffect, useState } from "react";
import { Clock, X } from "lucide-react";

interface ActiveOffer {
  id: string;
  title: string;
  description: string;
  bannerUrl: string;
  delaySecs: number;
  expiresAt: string;
}

function formatRemaining(ms: number): string {
  if (ms <= 0) return "Expired";
  const totalSecs = Math.floor(ms / 1000);
  const days = Math.floor(totalSecs / 86400);
  const hours = Math.floor((totalSecs % 86400) / 3600);
  const minutes = Math.floor((totalSecs % 3600) / 60);
  const seconds = totalSecs % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0 || days > 0) parts.push(`${String(hours).padStart(2, "0")}h`);
  parts.push(`${String(minutes).padStart(2, "0")}m`);
  parts.push(`${String(seconds).padStart(2, "0")}s`);
  return parts.join(" ");
}

export function OfferPopup() {
  const [offer, setOffer] = useState<ActiveOffer | null>(null);
  const [visible, setVisible] = useState(false);
  const [remainingMs, setRemainingMs] = useState(0);

  useEffect(() => {
    let showTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    fetch("/api/offers/active", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled || !data?.offer) return;
        const active: ActiveOffer = data.offer;
        const expiresMs = new Date(active.expiresAt).getTime();
        if (expiresMs <= Date.now()) return;

        const seenKey = `anvi_seen_offer_${active.id}`;
        try {
          if (localStorage.getItem(seenKey)) return;
        } catch {
          // ignore storage errors
        }

        const delayMs = Math.max(1000, (active.delaySecs || 15) * 1000);
        showTimer = setTimeout(() => {
          if (cancelled) return;
          const nowLeft = expiresMs - Date.now();
          if (nowLeft <= 0) return;
          try {
            localStorage.setItem(seenKey, "1");
          } catch {
            // ignore
          }
          setOffer(active);
          setRemainingMs(nowLeft);
          setVisible(true);
        }, delayMs);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (showTimer) clearTimeout(showTimer);
    };
  }, []);

  useEffect(() => {
    if (!visible || !offer) return;
    const expiresMs = new Date(offer.expiresAt).getTime();
    const interval = setInterval(() => {
      const left = expiresMs - Date.now();
      if (left <= 0) {
        setVisible(false);
        clearInterval(interval);
      } else {
        setRemainingMs(left);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [visible, offer]);

  if (!visible || !offer) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={offer.title}
      onClick={() => setVisible(false)}
    >
      <div
        className="relative w-full max-w-md overflow-hidden rounded-2xl border-2 border-[var(--accent-gold)] bg-[var(--bg-canvas)] shadow-2xl sm:max-w-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setVisible(false)}
          aria-label="Close offer"
          className="anvi-interactive absolute top-3 right-3 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--accent-gold)]/60 bg-[var(--bg-dark)]/90 text-white shadow-md hover:bg-[var(--bg-dark)]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="relative bg-[var(--bg-subtle)]">
          <img
            src={offer.bannerUrl}
            alt={offer.title}
            className="max-h-[52vh] w-full object-cover"
          />
        </div>

        <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 text-center sm:p-6">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-gold)]/50 bg-[var(--bg-subtle)] px-3 py-1 font-mono text-[11px] font-medium text-[var(--accent-primary)]">
            <Clock className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
            <span>Ends in {formatRemaining(remainingMs)}</span>
          </div>

          <h3 className="mt-3 font-serif text-xl font-semibold text-[var(--text-primary)] sm:text-2xl">
            {offer.title}
          </h3>

          {offer.description && (
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
              {offer.description}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
