"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { CustomerProfile } from "./CustomerAuthModal";

const TAB_SESSION_KEY = "anvi_customer_tab_session_v1";
const INACTIVITY_LIMIT_MS = 45 * 60 * 1000; // 45 minutes without scroll/activity

interface StoredTabSession {
  user: CustomerProfile;
  lastActivityAt: number;
}

interface CustomerAuthContextValue {
  user: CustomerProfile | null;
  setUser: (user: CustomerProfile | null) => void;
  logout: () => Promise<void>;
}

const CustomerAuthContext = createContext<CustomerAuthContextValue | null>(null);

export function CustomerAuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, setUserState] = useState<CustomerProfile | null>(null);
  const lastWriteRef = useRef<number>(0);

  const logout = useCallback(async () => {
    setUserState(null);
    try {
      sessionStorage.removeItem(TAB_SESSION_KEY);
    } catch {
      // ignore
    }
    try {
      await fetch("/api/auth/me", { method: "POST", cache: "no-store" });
    } catch {
      // ignore
    }
  }, []);

  const setUser = useCallback((nextUser: CustomerProfile | null) => {
    setUserState(nextUser);
    try {
      if (nextUser) {
        const payload: StoredTabSession = {
          user: nextUser,
          lastActivityAt: Date.now(),
        };
        sessionStorage.setItem(TAB_SESSION_KEY, JSON.stringify(payload));
      } else {
        sessionStorage.removeItem(TAB_SESSION_KEY);
      }
    } catch {
      // ignore
    }
  }, []);

  // Restore active tab session on mount (or verify with server if tab session exists)
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try {
        const raw = sessionStorage.getItem(TAB_SESSION_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as StoredTabSession;
          const inactiveTooLong =
            !parsed?.lastActivityAt ||
            Date.now() - parsed.lastActivityAt > INACTIVITY_LIMIT_MS;

          if (inactiveTooLong || !parsed?.user?.id) {
            void logout();
            return;
          }

          setUserState(parsed.user);
          // Refresh server session silently in background
          fetch("/api/auth/me", { cache: "no-store" })
            .then((r) => r.json())
            .then((d) => {
              if (d?.user) {
                setUserState(d.user);
              }
            })
            .catch(() => {});
          return;
        }
      } catch {
        // ignore
      }

      // New tab opened with no tab session: ensure no stale cookie auto-logs in
      fetch("/api/auth/me", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => {
          if (d?.user) {
            // Clear stale cookie from a previously closed tab
            void fetch("/api/auth/me", { method: "POST", cache: "no-store" });
          }
        })
        .catch(() => {});
    });

    return () => cancelAnimationFrame(id);
  }, [logout]);

  // Track scrolling & user activity; auto-logout after 45 minutes of inactivity
  useEffect(() => {
    if (!user) return;

    const recordActivity = () => {
      const now = Date.now();
      if (now - lastWriteRef.current < 5000) return;
      lastWriteRef.current = now;
      try {
        const payload: StoredTabSession = { user, lastActivityAt: now };
        sessionStorage.setItem(TAB_SESSION_KEY, JSON.stringify(payload));
      } catch {
        // ignore
      }
    };

    const events = ["scroll", "touchstart", "click", "keydown"] as const;
    events.forEach((ev) =>
      window.addEventListener(ev, recordActivity, { passive: true })
    );

    const interval = setInterval(() => {
      try {
        const raw = sessionStorage.getItem(TAB_SESSION_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as StoredTabSession;
        if (Date.now() - parsed.lastActivityAt > INACTIVITY_LIMIT_MS) {
          void logout();
        }
      } catch {
        // ignore
      }
    }, 30_000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, recordActivity));
      clearInterval(interval);
    };
  }, [user, logout]);

  return (
    <CustomerAuthContext.Provider value={{ user, setUser, logout }}>
      {children}
    </CustomerAuthContext.Provider>
  );
}

export function useCustomerAuth() {
  const ctx = useContext(CustomerAuthContext);
  if (!ctx) {
    throw new Error("useCustomerAuth must be used inside CustomerAuthProvider");
  }
  return ctx;
}
