import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useRegisterSW } from "virtual:pwa-register/react";
import { Button } from "@/components/ui/button";
import { RefreshCw, X } from "lucide-react";

const PENDING_KEY = "agrocrest_sw_update_pending";
const RELOAD_GUARD_KEY = "agrocrest_sw_last_reload_at";
const POLL_INTERVAL_MS = 15 * 60 * 1000;
const FOCUS_THROTTLE_MS = 60 * 1000;
const RELOAD_COOLDOWN_MS = 15 * 1000;

const DELICATE_PATH_PREFIXES = [
  "/dashboard",
  "/shop/checkout",
  "/auth",
  "/forgot-password",
  "/profile",
  "/customer-portal",
];

function isDelicatePath(pathname: string): boolean {
  return DELICATE_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function hasActiveDelicateInput(): boolean {
  if (typeof document === "undefined") return false;
  if (document.querySelector('[role="dialog"]')) return true;

  const active = document.activeElement as HTMLElement | null;
  if (active) {
    const tag = active.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || active.isContentEditable) {
      return true;
    }
  }

  const dirtyFields = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    'textarea, input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"])',
  );
  for (const el of dirtyFields) {
    if (el.value && el.value.trim().length > 0 && isDelicatePath(window.location.pathname)) {
      return true;
    }
  }
  return false;
}

function canReloadNow(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || "0");
    return Date.now() - last > RELOAD_COOLDOWN_MS;
  } catch {
    return true;
  }
}

export default function PWAUpdateController() {
  const location = useLocation();
  const [dismissed, setDismissed] = useState(false);
  const [applying, setApplying] = useState(false);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const lastCheckAtRef = useRef<number>(0);
  const mountedAtRef = useRef<number>(Date.now());

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, reg) {
      if (!reg) return;
      registrationRef.current = reg;
      void reg.update().catch(() => {});
    },
    onNeedRefresh() {
      try {
        localStorage.setItem(PENDING_KEY, "1");
      } catch {
        // ignore storage restrictions
      }
      setDismissed(false);
    },
  });

  const applyUpdate = useCallback(async () => {
    if (applying || !canReloadNow()) return;
    setApplying(true);
    try {
      localStorage.removeItem(PENDING_KEY);
      sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }

    try {
      await updateServiceWorker(true);
      // Fallback reload if controllerchange doesn't fire within 1.2s
      window.setTimeout(() => {
        window.location.reload();
      }, 1200);
    } catch {
      window.location.reload();
    }
  }, [applying, updateServiceWorker]);

  const checkForUpdate = useCallback(async (force = false) => {
    if (!("serviceWorker" in navigator) || !navigator.onLine) return;
    const now = Date.now();
    if (!force && now - lastCheckAtRef.current < FOCUS_THROTTLE_MS) return;
    lastCheckAtRef.current = now;

    try {
      const reg = registrationRef.current ?? (await navigator.serviceWorker.getRegistration());
      if (!reg) return;
      registrationRef.current = reg;
      await reg.update();

      if (reg.waiting) {
        try {
          localStorage.setItem(PENDING_KEY, "1");
        } catch {
          // ignore
        }
        setNeedRefresh(true);
      }
    } catch {
      // ignore transient network failures
    }
  }, [setNeedRefresh]);

  // Tab focus, online reconnect, and periodic polling
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    void checkForUpdate(true);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void checkForUpdate(false);
      }
    };
    const onOnline = () => void checkForUpdate(true);
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void checkForUpdate(true);
      }
    }, POLL_INTERVAL_MS);

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", onOnline);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onOnline);
    };
  }, [checkForUpdate]);

  // Persistent reload when a new version is waiting and user is NOT doing delicate work
  useEffect(() => {
    let hasPendingFlag = false;
    try {
      hasPendingFlag = localStorage.getItem(PENDING_KEY) === "1";
    } catch {
      hasPendingFlag = false;
    }

    const regWaiting = Boolean(registrationRef.current?.waiting);
    if (!needRefresh && !regWaiting) {
      // If flag lingered after SW already activated between visits, clear it cleanly
      if (hasPendingFlag && Date.now() - mountedAtRef.current > 4000) {
        try {
          localStorage.removeItem(PENDING_KEY);
        } catch {
          // ignore
        }
      }
      return;
    }

    const isStartupBoot = Date.now() - mountedAtRef.current < 3500;
    const delicate = hasActiveDelicateInput() || (!isStartupBoot && isDelicatePath(location.pathname));

    if (!delicate && canReloadNow()) {
      void applyUpdate();
    }
  }, [needRefresh, location.pathname, applyUpdate]);

  if (!needRefresh || dismissed) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-[60] animate-in slide-in-from-top duration-300"
    >
      <div className="rounded-xl border border-emerald-500/40 bg-card/95 backdrop-blur p-3.5 shadow-lg flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-tight">New update available</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Reload to get the latest AgroCrest fixes and features.
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <Button size="sm" onClick={() => void applyUpdate()} disabled={applying}>
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${applying ? "animate-spin" : ""}`} />
            {applying ? "Updating..." : "Update Now"}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8"
            aria-label="Remind me later"
            onClick={() => setDismissed(true)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
