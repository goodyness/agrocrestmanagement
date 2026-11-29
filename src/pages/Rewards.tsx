import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import QRCode from "qrcode";
import { supabase } from "@/integrations/supabase/client";
import {
  encodeLoyaltyQrValue,
  formatNaira,
  type CustomerRewardsPayload,
  type LoyaltyReward,
  type LoyaltyStamp,
} from "@/lib/loyalty";
import { downloadLoyaltyCardPdf, downloadLoyaltyCardPng } from "@/lib/loyaltyCardExport";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  FileDown,
  Gift,
  History,
  Loader2,
  LogOut,
  PartyPopper,
  QrCode,
  RefreshCw,
  Sparkles,
  Sprout,
  UserPlus,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";

const STORAGE_KEY = "agrocrest_rewards_identifier";
const OFFLINE_CACHE_PREFIX = "agrocrest_rewards_offline_v1:";
const CELEBRATED_STORAGE_KEY = "agrocrest_rewards_celebrated_ids";
const PAGE_SIZE = 30;

interface CachedPayload {
  savedAt: string;
  identifier: string;
  payload: CustomerRewardsPayload;
}

const CONFETTI_PIECES = [
  { left: "8%", delay: "0s", color: "bg-amber-400" },
  { left: "18%", delay: "0.35s", color: "bg-emerald-400" },
  { left: "28%", delay: "0.15s", color: "bg-yellow-300" },
  { left: "38%", delay: "0.5s", color: "bg-emerald-500" },
  { left: "50%", delay: "0.1s", color: "bg-amber-300" },
  { left: "62%", delay: "0.4s", color: "bg-lime-400" },
  { left: "74%", delay: "0.25s", color: "bg-amber-500" },
  { left: "84%", delay: "0.55s", color: "bg-emerald-300" },
  { left: "92%", delay: "0.2s", color: "bg-yellow-400" },
];

const DEV_DEMO_DATA: CustomerRewardsPayload = {
  customer: {
    name: "Adebayo Ogunleye (Demo)",
    customer_type: "regular",
    has_email: true,
    email_masked: "ad***@example.com",
    phone_masked: "*******4321",
  },
  account: {
    id: "demo-account",
    qr_token: "9f8e7d6c5b4a3210fedcba9876543210",
    cycle_number: 2,
    current_count: 10,
    status: "active",
    effective_status: "active",
    count_before_break: null,
    last_purchase_at: new Date().toISOString(),
    last_purchase_date: "2026-11-29",
    days_remaining: 5,
    broken_at: null,
  },
  settings: {
    is_active: true,
    max_gap_days: 5,
    warning_days_before: 1,
    max_stamps_per_day: 2,
  },
  tiers: [
    { id: "t1", tier_order: 1, target_count: 10, reward_name: "Free crate of eggs", reward_description: "1 full crate of fresh farm eggs", is_active: true },
    { id: "t2", tier_order: 2, target_count: 25, reward_name: "2 crates + dressed chicken", reward_description: "Reward for 25 qualifying purchases", is_active: true },
    { id: "t3", tier_order: 3, target_count: 40, reward_name: "AgroCrest Festive Hamper", reward_description: "Premium farm bundle", is_active: true },
  ],
  stamps: Array.from({ length: 10 }, (_, i) => ({
    id: `demo-stamp-${i + 1}`,
    cycle_number: 2,
    slot_number: i + 1,
    sale_date: `2026-11-${String(20 + i).padStart(2, "0")}`,
    product_name: i % 2 === 0 ? "Fresh Eggs" : "Broiler Chicken",
    quantity: i % 2 === 0 ? 2 : 1,
    unit: i % 2 === 0 ? "crates" : "birds",
    total_amount: i % 2 === 0 ? 9600 : 8500,
    created_at: new Date().toISOString(),
  })),
  rewards: [
    {
      id: "demo-r-unlocked",
      tier_id: "t1",
      cycle_number: 2,
      reward_name: "Free crate of eggs",
      target_count: 10,
      status: "unlocked",
      unlocked_at: "2026-11-29T09:30:00Z",
      delivered_at: null,
    },
    {
      id: "demo-r-claimed-1",
      tier_id: "t1",
      cycle_number: 1,
      reward_name: "Free crate of eggs",
      target_count: 10,
      status: "delivered",
      unlocked_at: "2026-10-14T11:00:00Z",
      delivered_at: "2026-10-15T15:20:00Z",
    },
    {
      id: "demo-r-claimed-2",
      tier_id: "t2",
      cycle_number: 1,
      reward_name: "2 crates + dressed chicken",
      target_count: 25,
      status: "delivered",
      unlocked_at: "2026-10-28T10:15:00Z",
      delivered_at: "2026-10-29T16:40:00Z",
    },
  ],
};

function shortPurchaseDate(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  if (monthIdx < 0 || monthIdx > 11 || Number.isNaN(day)) return dateStr;
  return `${months[monthIdx]} ${day}`;
}

function readOfflineCache(identifier?: string): CachedPayload | null {
  try {
    const key = identifier
      ? `${OFFLINE_CACHE_PREFIX}${identifier.trim().toLowerCase()}`
      : localStorage.getItem(`${OFFLINE_CACHE_PREFIX}last_key`);
    if (!key) return null;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as CachedPayload;
  } catch {
    return null;
  }
}

function writeOfflineCache(identifier: string, payload: CustomerRewardsPayload) {
  try {
    const key = `${OFFLINE_CACHE_PREFIX}${identifier.trim().toLowerCase()}`;
    const entry: CachedPayload = {
      savedAt: new Date().toISOString(),
      identifier: identifier.trim(),
      payload,
    };
    localStorage.setItem(key, JSON.stringify(entry));
    localStorage.setItem(`${OFFLINE_CACHE_PREFIX}last_key`, key);
  } catch {
    // ignore quota errors
  }
}

function getCelebratedIds(): Set<string> {
  try {
    const raw = localStorage.getItem(CELEBRATED_STORAGE_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function markCelebratedIds(ids: string[]) {
  try {
    const existing = getCelebratedIds();
    ids.forEach((id) => existing.add(id));
    localStorage.setItem(CELEBRATED_STORAGE_KEY, JSON.stringify(Array.from(existing)));
  } catch {
    // ignore storage errors
  }
}

export default function Rewards() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialMode = searchParams.get("mode") === "register" ? "register" : "login";
  const [authTab, setAuthTab] = useState<"login" | "register">(initialMode);
  const [identifier, setIdentifier] = useState("");
  const [regForm, setRegForm] = useState({
    name: "",
    phone: "",
    email: "",
    address: "",
    customer_type: "individual",
  });
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState<CustomerRewardsPayload | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [qrOpen, setQrOpen] = useState(false);
  const [bookPage, setBookPage] = useState(0);
  const [selectedStamp, setSelectedStamp] = useState<LoyaltyStamp | null>(null);
  const [isDemoPreview, setIsDemoPreview] = useState(false);
  const [exporting, setExporting] = useState<"png" | "pdf" | null>(null);

  // Offline & Celebration state
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [offlineSavedAt, setOfflineSavedAt] = useState<string | null>(null);
  const [celebrationRewards, setCelebrationRewards] = useState<LoyaltyReward[]>([]);
  const [celebrationOpen, setCelebrationOpen] = useState(false);

  const checkCelebrations = useCallback((payload: CustomerRewardsPayload, demo = false) => {
    const unlocked = (payload.rewards || []).filter((r) => r.status === "unlocked");
    if (!unlocked.length) return;
    if (demo) {
      setCelebrationRewards(unlocked);
      setCelebrationOpen(true);
      return;
    }
    const seen = getCelebratedIds();
    const unseen = unlocked.filter((r) => !seen.has(r.id));
    if (unseen.length > 0) {
      setCelebrationRewards(unseen);
      setCelebrationOpen(true);
    }
  }, []);

  const closeCelebration = () => {
    if (!isDemoPreview && celebrationRewards.length > 0) {
      markCelebratedIds(celebrationRewards.map((r) => r.id));
    }
    setCelebrationOpen(false);
  };

  const performLogin = useCallback(
    async (rawId: string, silent = false) => {
      const clean = rawId.trim();
      if (!clean) {
        if (!silent) toast.error("Enter your phone number or email");
        return;
      }

      // If browser is offline, immediately serve cached data if available
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const cached = readOfflineCache(clean);
        if (cached) {
          setData(cached.payload);
          setOfflineSavedAt(cached.savedAt);
          setBookPage(
            Math.max(0, Math.floor(Math.max(0, cached.payload.account.current_count - 1) / PAGE_SIZE)),
          );
          if (!silent) toast.info("Offline mode: loaded your saved Loyalty Book");
          return;
        }
        if (!silent) toast.error("You are offline and no saved Loyalty Book was found for this account.");
        return;
      }

      if (silent) setRefreshing(true);
      else setLoading(true);

      try {
        const { data: res, error } = await supabase.functions.invoke("loyalty-customer-auth", {
          body: { action: "login", identifier: clean },
        });

        if (error || res?.error) {
          // If network/Edge Function unreachable, fall back to offline cache if available
          const msg = res?.error || error?.message || "Could not sign in";
          if (!res?.error) {
            const cached = readOfflineCache(clean);
            if (cached) {
              setData(cached.payload);
              setOfflineSavedAt(cached.savedAt);
              setBookPage(
                Math.max(0, Math.floor(Math.max(0, cached.payload.account.current_count - 1) / PAGE_SIZE)),
              );
              if (!silent) toast.info("Connection unavailable — showing your saved offline Loyalty Book");
              return;
            }
          }
          if (!silent) toast.error(msg);
          if (silent && res?.error) localStorage.removeItem(STORAGE_KEY);
          return;
        }

        const payload = res as CustomerRewardsPayload;
        setData(payload);
        setOfflineSavedAt(null);
        localStorage.setItem(STORAGE_KEY, clean);
        writeOfflineCache(clean, payload);
        const activeCount = payload.account.current_count;
        setBookPage(Math.max(0, Math.floor(Math.max(0, activeCount - 1) / PAGE_SIZE)));
        checkCelebrations(payload, false);
        if (!silent) toast.success(`Welcome back, ${payload.customer.name}!`);
      } catch {
        const cached = readOfflineCache(clean);
        if (cached) {
          setData(cached.payload);
          setOfflineSavedAt(cached.savedAt);
          if (!silent) toast.info("Offline mode: showing your saved Loyalty Book");
        } else if (!silent) {
          toast.error("Network error while signing in");
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [checkCelebrations],
  );

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && !isDemoPreview) void performLogin(saved, true);
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [isDemoPreview, performLogin]);

  useEffect(() => {
    const mode = searchParams.get("mode");
    if (mode === "register") setAuthTab("register");
    else if (mode === "login") setAuthTab("login");
  }, [searchParams]);

  useEffect(() => {
    if (import.meta.env.DEV && searchParams.get("preview") === "demo") {
      setIsDemoPreview(true);
      setData(DEV_DEMO_DATA);
      setOfflineSavedAt(null);
      setBookPage(0);
      checkCelebrations(DEV_DEMO_DATA, true);
      return;
    }
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      setIdentifier(saved);
      void performLogin(saved, true);
    } else if (typeof navigator !== "undefined" && !navigator.onLine) {
      const lastCached = readOfflineCache();
      if (lastCached) {
        setIdentifier(lastCached.identifier);
        setData(lastCached.payload);
        setOfflineSavedAt(lastCached.savedAt);
      }
    }
  }, [performLogin, searchParams, checkCelebrations]);

  useEffect(() => {
    if (!data?.account.qr_token) {
      setQrDataUrl("");
      return;
    }
    QRCode.toDataURL(encodeLoyaltyQrValue(data.account.qr_token), {
      width: 280,
      margin: 2,
      color: { dark: "#173e2a", light: "#ffffff" },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(""));
  }, [data?.account.qr_token]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regForm.name.trim()) {
      toast.error("Please enter your full name");
      return;
    }
    if (!regForm.phone.trim() && !regForm.email.trim()) {
      toast.error("Enter at least a phone number or email address");
      return;
    }
    if (!isOnline) {
      toast.error("Internet connection is required to create a new profile.");
      return;
    }

    setLoading(true);
    try {
      const { data: res, error } = await supabase.functions.invoke("loyalty-customer-auth", {
        body: { action: "register", ...regForm },
      });

      if (error || res?.error) {
        toast.error(res?.error || error?.message || "Registration failed");
        return;
      }

      const payload = res as CustomerRewardsPayload & { welcome_sent?: boolean };
      setData(payload);
      setOfflineSavedAt(null);
      const loginKey = regForm.phone.trim() || regForm.email.trim();
      setIdentifier(loginKey);
      localStorage.setItem(STORAGE_KEY, loginKey);
      writeOfflineCache(loginKey, payload);
      setBookPage(0);
      toast.success(
        payload.welcome_sent
          ? "Rewards profile created! A welcome email was sent to you."
          : "Rewards profile created! Show your QR code on your next purchase.",
      );
    } catch {
      toast.error("Could not create profile right now");
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = () => {
    localStorage.removeItem(STORAGE_KEY);
    setData(null);
    setIsDemoPreview(false);
    setOfflineSavedAt(null);
    setCelebrationOpen(false);
    setIdentifier("");
    setSelectedStamp(null);
    if (searchParams.get("preview")) {
      setSearchParams({}, { replace: true });
    }
  };

  const handleDownloadCard = async (format: "png" | "pdf") => {
    if (!data) return;
    setExporting(format);
    try {
      const cardParams = {
        customerName: data.customer.name,
        contactLabel: data.customer.phone_masked || data.customer.email_masked || "",
        qrToken: data.account.qr_token,
        cycleNumber: data.account.cycle_number,
      };
      if (format === "png") await downloadLoyaltyCardPng(cardParams);
      else await downloadLoyaltyCardPdf(cardParams);
      toast.success(`Downloaded ${format.toUpperCase()} Loyalty Card`);
    } catch {
      toast.error(`Could not export ${format.toUpperCase()} card`);
    } finally {
      setExporting(null);
    }
  };

  const currentCycleStamps = useMemo(() => {
    if (!data) return [];
    return data.stamps.filter((s) => s.cycle_number === data.account.cycle_number);
  }, [data]);

  const stampBySlot = useMemo(() => {
    const map = new Map<number, LoyaltyStamp>();
    for (const s of currentCycleStamps) {
      map.set(s.slot_number, s);
    }
    return map;
  }, [currentCycleStamps]);

  const tierByTarget = useMemo(() => {
    const map = new Map<number, string>();
    for (const t of data?.tiers || []) {
      map.set(t.target_count, t.reward_name);
    }
    return map;
  }, [data?.tiers]);

  const unlockedGifts = useMemo(
    () => (data?.rewards || []).filter((r) => r.status === "unlocked"),
    [data?.rewards],
  );
  const claimedGifts = useMemo(
    () => (data?.rewards || []).filter((r) => r.status === "delivered"),
    [data?.rewards],
  );

  const isBroken = data?.account.effective_status === "broken";
  const activeCount = isBroken ? 0 : (data?.account.current_count ?? 0);

  const nextTier = useMemo(() => {
    if (!data?.tiers.length) return null;
    if (isBroken) return data.tiers[0];
    return data.tiers.find((t) => t.target_count > activeCount) ?? null;
  }, [data?.tiers, isBroken, activeCount]);

  const maxTarget = data?.tiers.length
    ? Math.max(...data.tiers.map((t) => t.target_count), activeCount)
    : Math.max(30, activeCount);
  const totalPages = Math.max(1, Math.ceil(Math.max(maxTarget, PAGE_SIZE) / PAGE_SIZE));
  const safePage = Math.min(bookPage, totalPages - 1);
  const pageStart = safePage * PAGE_SIZE + 1;
  const pageSlots = Array.from({ length: PAGE_SIZE }, (_, idx) => pageStart + idx);

  const remainingToNext = nextTier ? Math.max(0, nextTier.target_count - activeCount) : 0;
  const progressPct = nextTier
    ? Math.min(100, Math.round((activeCount / nextTier.target_count) * 100))
    : 100;

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-background to-muted/20">
      <header className="border-b border-border/50 bg-card/95 backdrop-blur sticky top-0 z-10">
        <div className="container max-w-3xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-emerald-900 text-white flex items-center justify-center shadow-sm">
              <Sprout className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight">AgroCrest Rewards</h1>
              <p className="text-[11px] text-muted-foreground">Loyalty Book &amp; Customer QR</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {data && !isDemoPreview && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void performLogin(identifier, true)}
                disabled={refreshing}
                title="Refresh progress"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={() => navigate("/")}>
              <ArrowLeft className="h-4 w-4 mr-1" />
              Home
            </Button>
          </div>
        </div>
      </header>

      <main className="container max-w-3xl mx-auto px-4 py-6 space-y-5">
        {(!isOnline || offlineSavedAt) && (
          <Card className="border-amber-500/40 bg-amber-500/10">
            <CardContent className="p-3 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <WifiOff className="h-4 w-4 text-amber-600 shrink-0" />
                <span>
                  <b>Offline Mode:</b>{" "}
                  {offlineSavedAt
                    ? `Showing saved Loyalty Book from ${new Date(offlineSavedAt).toLocaleString()}. Your QR code works offline.`
                    : "No internet connection. Saved cards remain viewable offline."}
                </span>
              </div>
              {isOnline && identifier && !isDemoPreview && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs shrink-0"
                  onClick={() => void performLogin(identifier, true)}
                >
                  Sync Now
                </Button>
              )}
            </CardContent>
          </Card>
        )}

        {!data ? (
          <Card className="max-w-md mx-auto shadow-md">
            <CardHeader className="text-center pb-3">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-emerald-900/10 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mb-2">
                <Gift className="h-6 w-6 animate-gift-float" />
              </div>
              <CardTitle>AgroCrest Farm Loyalty</CardTitle>
              <CardDescription>
                Track your qualifying purchases, keep your streak alive, and unlock farm gifts.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs
                value={authTab}
                onValueChange={(v) => {
                  const next = v as "login" | "register";
                  setAuthTab(next);
                  setSearchParams(next === "register" ? { mode: "register" } : {}, { replace: true });
                }}
              >
                <TabsList className="grid grid-cols-2 w-full mb-4">
                  <TabsTrigger value="login">Sign In</TabsTrigger>
                  <TabsTrigger value="register">Create Profile</TabsTrigger>
                </TabsList>

                <TabsContent value="login" className="space-y-4">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void performLogin(identifier);
                    }}
                    className="space-y-4"
                  >
                    <div className="space-y-2">
                      <Label htmlFor="loyalty-identifier">Phone Number or Email</Label>
                      <Input
                        id="loyalty-identifier"
                        placeholder="e.g. 08012345678 or you@email.com"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        required
                      />
                    </div>
                    <Button type="submit" className="w-full" disabled={loading}>
                      {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                      Open My Loyalty Book
                    </Button>
                  </form>
                  <div className="pt-3 border-t text-center space-y-2">
                    <p className="text-xs text-muted-foreground">Visiting AgroCrest Rewards for the first time?</p>
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={() => {
                        setAuthTab("register");
                        setSearchParams({ mode: "register" }, { replace: true });
                      }}
                    >
                      <UserPlus className="h-4 w-4 mr-2" />
                      Create a Customer Profile
                    </Button>
                  </div>
                </TabsContent>

                <TabsContent value="register">
                  <form onSubmit={handleRegister} className="space-y-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="reg-name">Full Name *</Label>
                      <Input
                        id="reg-name"
                        placeholder="e.g. Adebayo Ogunleye"
                        value={regForm.name}
                        onChange={(e) => setRegForm((p) => ({ ...p, name: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="reg-phone">Phone Number</Label>
                        <Input
                          id="reg-phone"
                          placeholder="08012345678"
                          value={regForm.phone}
                          onChange={(e) => setRegForm((p) => ({ ...p, phone: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="reg-email">Email (for progress alerts)</Label>
                        <Input
                          id="reg-email"
                          type="email"
                          placeholder="you@example.com"
                          value={regForm.email}
                          onChange={(e) => setRegForm((p) => ({ ...p, email: e.target.value }))}
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="reg-address">Address (optional)</Label>
                      <Input
                        id="reg-address"
                        placeholder="Delivery or pickup area"
                        value={regForm.address}
                        onChange={(e) => setRegForm((p) => ({ ...p, address: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="reg-type">Customer Type</Label>
                      <select
                        id="reg-type"
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={regForm.customer_type}
                        onChange={(e) => setRegForm((p) => ({ ...p, customer_type: e.target.value }))}
                      >
                        <option value="individual">Individual / Walk-in</option>
                        <option value="retail">Retailer</option>
                        <option value="wholesale">Wholesale Buyer</option>
                        <option value="regular">Regular Customer</option>
                      </select>
                    </div>
                    <Button type="submit" className="w-full" disabled={loading}>
                      {loading ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <UserPlus className="h-4 w-4 mr-2" />
                      )}
                      Create Loyalty Card &amp; Get QR
                    </Button>
                    <p className="text-[11px] text-center text-muted-foreground">
                      By creating a profile, you agree to our{" "}
                      <Link to="/rewards/terms" className="underline hover:text-foreground">
                        Rewards Terms &amp; Customer Policy
                      </Link>
                      .
                    </p>
                  </form>
                </TabsContent>
              </Tabs>
              {import.meta.env.DEV && (
                <div className="mt-4 pt-3 border-t text-center">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-xs text-muted-foreground"
                    onClick={() => {
                      setIsDemoPreview(true);
                      setData(DEV_DEMO_DATA);
                      setOfflineSavedAt(null);
                      setBookPage(0);
                      checkCelebrations(DEV_DEMO_DATA, true);
                    }}
                  >
                    <Eye className="h-3.5 w-3.5 mr-1.5" />
                    Preview Sample Customer Dashboard (Local Dev)
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <>
            {isDemoPreview && (
              <Card className="border-primary/40 bg-primary/5 animate-rewards-pop">
                <CardContent className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span>
                    <b>Local Dev Preview:</b> Showing sample Loyalty Book (10 stamps, unlocked gift + claimed gift history).
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      className="h-7 text-xs"
                      onClick={() => checkCelebrations(data, true)}
                    >
                      <PartyPopper className="h-3.5 w-3.5 mr-1" />
                      Replay Celebration
                    </Button>
                    <Button size="sm" variant="outline" className="h-7 text-xs" onClick={handleSignOut}>
                      Exit Preview
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Loyalty Hero Card with Quick "My QR" Button at Top */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-800 text-white p-5 sm:p-6 shadow-lg animate-rewards-pop">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] tracking-widest uppercase text-emerald-200/90 font-semibold">
                    AgroCrest Farm · {data.customer.name}
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-bold mt-1">My Loyalty Book</h2>
                  <p className="text-sm text-emerald-100/80">Your purchases. Your rewards.</p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  className="bg-white text-emerald-950 hover:bg-emerald-50 shrink-0 rounded-xl font-semibold shadow-sm"
                  onClick={() => setQrOpen(true)}
                >
                  <QrCode className="h-4 w-4 mr-1.5" />
                  My QR
                </Button>
              </div>

              <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs text-emerald-200">
                    Cycle #{data.account.cycle_number} progress
                  </p>
                  <p className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                    {activeCount}
                    {nextTier ? ` / ${nextTier.target_count}` : " stamps"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {isBroken ? (
                    <Badge className="bg-rose-500/20 text-rose-100 border border-rose-300/40">
                      Streak Broken (was {data.account.count_before_break ?? data.account.current_count})
                    </Badge>
                  ) : data.account.days_remaining !== null ? (
                    <Badge
                      className={
                        data.account.days_remaining <= data.settings.warning_days_before
                          ? "bg-amber-400 text-amber-950 animate-pulse"
                          : "bg-white/15 text-white border border-white/20"
                      }
                    >
                      {data.account.days_remaining === 0
                        ? "Buy today to keep streak!"
                        : `${data.account.days_remaining} day${data.account.days_remaining === 1 ? "" : "s"} left in streak`}
                    </Badge>
                  ) : (
                    <Badge className="bg-white/15 text-white border border-white/20">
                      Ready for 1st stamp
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            {unlockedGifts.length > 0 && (
              <Card className="border-amber-500/60 bg-amber-500/10 animate-gift-shine">
                <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0 animate-gift-float">
                      <PartyPopper className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-bold text-sm">
                        You have {unlockedGifts.length} unlocked gift{unlockedGifts.length > 1 ? "s" : ""} ready to claim!
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {unlockedGifts.map((g) => g.reward_name).join(", ")} — present your QR at the farm.
                      </p>
                    </div>
                  </div>
                  <Button size="sm" onClick={() => setQrOpen(true)}>
                    <QrCode className="h-3.5 w-3.5 mr-1.5" />
                    Show My QR
                  </Button>
                </CardContent>
              </Card>
            )}

            {isBroken && (
              <Card className="border-amber-500/40 bg-amber-500/10">
                <CardContent className="p-4 flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-semibold">
                      Your previous streak paused after {data.settings.max_gap_days} days without a purchase.
                    </p>
                    <p className="text-muted-foreground mt-0.5">
                      Your next purchase will start a fresh cycle from #1 — or ask AgroCrest Admin if your streak is eligible to be restored.
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 30-box paginated grid with purchase date & shining gift boxes */}
            <Card>
              <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">
                    Purchase Slots ({pageStart} – {pageStart + PAGE_SIZE - 1})
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Up to {data.settings.max_stamps_per_day} qualifying purchases per day count toward your streak.
                  </CardDescription>
                </div>
                {totalPages > 1 && (
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      disabled={safePage === 0}
                      onClick={() => setBookPage((p) => Math.max(0, p - 1))}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="text-xs text-muted-foreground px-1">
                      {safePage + 1}/{totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      disabled={safePage >= totalPages - 1}
                      onClick={() => setBookPage((p) => Math.min(totalPages - 1, p + 1))}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-5 sm:grid-cols-6 gap-2">
                  {pageSlots.map((slot) => {
                    const stamp = stampBySlot.get(slot);
                    const isStamped = !isBroken && slot <= activeCount;
                    const giftLabel = tierByTarget.get(slot);
                    return (
                      <button
                        type="button"
                        key={slot}
                        onClick={() => stamp && setSelectedStamp(stamp)}
                        title={
                          stamp
                            ? `#${slot} · ${stamp.sale_date} · ${stamp.product_name}`
                            : giftLabel
                              ? `Milestone ${slot}: ${giftLabel}`
                              : `Slot ${slot}`
                        }
                        className={`relative aspect-square rounded-xl border p-1 flex flex-col items-center justify-center transition-all duration-200 hover:scale-[1.03] ${
                          isStamped
                            ? giftLabel
                              ? "bg-gradient-to-br from-emerald-100 to-amber-100 dark:from-emerald-950/90 dark:to-amber-950/60 border-amber-500 text-emerald-950 dark:text-amber-200 font-semibold animate-gift-shine"
                              : "bg-emerald-100/90 dark:bg-emerald-950/70 border-emerald-500/60 text-emerald-900 dark:text-emerald-200 font-semibold"
                            : giftLabel
                              ? "border-amber-500/80 bg-amber-500/10 text-foreground animate-gift-shine"
                              : "border-border/60 bg-muted/20 text-muted-foreground"
                        }`}
                      >
                        <span className="text-[11px] sm:text-xs font-bold leading-none">{slot}</span>
                        {isStamped ? (
                          <>
                            {giftLabel ? (
                              <Gift className="h-3.5 w-3.5 mt-0.5 text-amber-600 dark:text-amber-300 animate-gift-float" />
                            ) : (
                              <Check className="h-3 w-3 mt-0.5 text-emerald-700 dark:text-emerald-300" />
                            )}
                            {stamp?.sale_date && (
                              <span className="text-[9px] leading-tight mt-0.5 opacity-85 truncate max-w-full">
                                {shortPurchaseDate(stamp.sale_date)}
                              </span>
                            )}
                          </>
                        ) : giftLabel ? (
                          <>
                            <Gift className="h-3.5 w-3.5 mt-0.5 text-amber-600 dark:text-amber-400 animate-gift-float" />
                            <span className="text-[8px] font-semibold text-amber-700 dark:text-amber-300 leading-none mt-0.5">
                              GIFT
                            </span>
                          </>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-muted-foreground">
                  Each box shows the qualifying purchase slot and date. Glowing boxes mark gift milestones.
                </p>
                {selectedStamp && (
                  <div className="p-3 rounded-lg bg-muted/50 border text-xs flex items-center justify-between gap-2 animate-rewards-pop">
                    <div>
                      <span className="font-semibold">Slot #{selectedStamp.slot_number}:</span>{" "}
                      {selectedStamp.quantity} {selectedStamp.unit} of {selectedStamp.product_name} (
                      {formatNaira(selectedStamp.total_amount)}) on {selectedStamp.sale_date}
                    </div>
                    <Button variant="ghost" size="sm" className="h-6 px-2" onClick={() => setSelectedStamp(null)}>
                      Close
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Animated Next Reward & Quick QR Card */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Card className="relative overflow-hidden border-amber-500/50 bg-gradient-to-br from-card via-card to-amber-500/10 rewards-shimmer-bar animate-gift-shine">
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] uppercase tracking-wider text-amber-700 dark:text-amber-300 font-semibold flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 animate-pulse" />
                      Next Reward
                    </p>
                    {nextTier && (
                      <Badge variant="outline" className="text-[10px] border-amber-500/50">
                        {activeCount}/{nextTier.target_count}
                      </Badge>
                    )}
                  </div>
                  {nextTier ? (
                    <>
                      <div className="flex items-center gap-2.5">
                        <div className="h-9 w-9 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0 animate-gift-float">
                          <Gift className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-base sm:text-lg font-bold leading-tight">{nextTier.reward_name}</p>
                          {nextTier.reward_description && (
                            <p className="text-xs text-muted-foreground truncate">{nextTier.reward_description}</p>
                          )}
                        </div>
                      </div>
                      <Progress value={progressPct} className="h-2" />
                      <p className="text-xs sm:text-sm text-emerald-700 dark:text-emerald-400 font-medium">
                        {remainingToNext === 0
                          ? "Milestone reached!"
                          : `${remainingToNext} more qualifying purchase${remainingToNext === 1 ? "" : "s"} to unlock`}
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      You have unlocked every active reward tier in this cycle!
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card
                className="cursor-pointer hover:border-primary/50 transition-all hover:shadow-md"
                onClick={() => setQrOpen(true)}
              >
                <CardContent className="p-5 flex items-center gap-4 h-full">
                  <div className="h-12 w-12 rounded-xl bg-emerald-900/10 text-emerald-800 dark:text-emerald-300 flex items-center justify-center shrink-0">
                    <QrCode className="h-6 w-6" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="font-bold">My Customer QR</p>
                    <p className="text-xs text-muted-foreground">
                      Tap to open your QR code, or save it as PNG/PDF to show staff anytime — even offline.
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Rewards, Claimed Gifts History & Purchase History */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <History className="h-4 w-4 text-primary" />
                  Gifts &amp; Purchase History
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="gifts">
                  <TabsList className="grid grid-cols-3 w-full mb-3">
                    <TabsTrigger value="gifts">
                      Ready ({unlockedGifts.length})
                    </TabsTrigger>
                    <TabsTrigger value="claimed">
                      Claimed ({claimedGifts.length})
                    </TabsTrigger>
                    <TabsTrigger value="purchases">
                      Purchases ({data.stamps.length})
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="gifts" className="space-y-2">
                    {unlockedGifts.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-6">
                        No gifts waiting to be claimed right now.
                      </p>
                    ) : (
                      unlockedGifts.map((r) => (
                        <div
                          key={r.id}
                          className="p-3 rounded-lg border border-amber-500/40 bg-amber-500/5 flex items-center justify-between gap-3"
                        >
                          <div>
                            <p className="font-semibold text-sm flex items-center gap-1.5">
                              <Gift className="h-4 w-4 text-amber-600 animate-gift-float" />
                              {r.reward_name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Cycle #{r.cycle_number} · Milestone {r.target_count} · Unlocked{" "}
                              {new Date(r.unlocked_at).toLocaleDateString()}
                            </p>
                          </div>
                          <Button size="sm" variant="outline" onClick={() => setQrOpen(true)}>
                            Show QR
                          </Button>
                        </div>
                      ))
                    )}
                  </TabsContent>

                  <TabsContent value="claimed" className="space-y-2">
                    {claimedGifts.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-6">
                        No gifts claimed yet. Once AgroCrest staff deliver an unlocked gift, it appears here.
                      </p>
                    ) : (
                      claimedGifts.map((r) => (
                        <div
                          key={r.id}
                          className="p-3 rounded-lg border flex items-center justify-between gap-3"
                        >
                          <div>
                            <p className="font-semibold text-sm">{r.reward_name}</p>
                            <p className="text-xs text-muted-foreground">
                              Cycle #{r.cycle_number} · Milestone {r.target_count} · Unlocked{" "}
                              {new Date(r.unlocked_at).toLocaleDateString()}
                              {r.delivered_at
                                ? ` · Claimed ${new Date(r.delivered_at).toLocaleDateString()}`
                                : ""}
                            </p>
                          </div>
                          <Badge className="bg-emerald-700 text-white shrink-0">
                            <CheckCircle2 className="h-3 w-3 mr-1" /> Claimed
                          </Badge>
                        </div>
                      ))
                    )}
                  </TabsContent>

                  <TabsContent value="purchases" className="space-y-2">
                    {data.stamps.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-6">
                        No qualifying purchases stamped yet.
                      </p>
                    ) : (
                      data.stamps.map((s) => (
                        <div
                          key={s.id}
                          className="p-3 rounded-lg border flex items-center justify-between gap-3"
                        >
                          <div>
                            <p className="font-medium text-sm">
                              #{s.slot_number} · {s.product_name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {s.sale_date} · {s.quantity} {s.unit} · Cycle #{s.cycle_number}
                            </p>
                          </div>
                          <span className="font-semibold text-sm">{formatNaira(s.total_amount)}</span>
                        </div>
                      ))
                    )}
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>

            <div className="flex items-center justify-between flex-wrap gap-2 text-xs text-muted-foreground pt-2">
              <div className="flex items-center gap-3 flex-wrap">
                <span>
                  Signed in as {data.customer.phone_masked || data.customer.email_masked}
                </span>
                <Link to="/rewards/terms" className="underline hover:text-foreground">
                  Rewards Terms &amp; Policy
                </Link>
              </div>
              <Button variant="ghost" size="sm" onClick={handleSignOut}>
                <LogOut className="h-3.5 w-3.5 mr-1" />
                Switch Account
              </Button>
            </div>
          </>
        )}
      </main>

      {/* Reward Unlocked Celebration Dialog */}
      <Dialog open={celebrationOpen} onOpenChange={(open) => !open && closeCelebration()}>
        <DialogContent className="max-w-sm text-center overflow-hidden">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-56 overflow-hidden">
            {CONFETTI_PIECES.map((c, idx) => (
              <span
                key={idx}
                style={{ left: c.left, animationDelay: c.delay }}
                className={`rewards-confetti-piece absolute top-0 h-2.5 w-2 rounded-sm ${c.color}`}
              />
            ))}
          </div>

          <div className="relative pt-4 pb-2 space-y-4 animate-rewards-pop">
            <div className="mx-auto h-16 w-16 rounded-2xl bg-amber-500/20 text-amber-500 flex items-center justify-center animate-gift-float shadow-md">
              <PartyPopper className="h-8 w-8" />
            </div>

            <DialogHeader className="text-center sm:text-center">
              <DialogTitle className="text-2xl font-extrabold">Congratulations!</DialogTitle>
              <DialogDescription>
                You reached a loyalty milestone and unlocked {celebrationRewards.length > 1 ? "new gifts" : "a gift"}!
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2">
              {celebrationRewards.map((reward) => (
                <div
                  key={reward.id}
                  className="rounded-xl border border-amber-500/60 bg-amber-500/10 p-3.5 animate-gift-shine"
                >
                  <p className="text-xs uppercase tracking-wider text-amber-700 dark:text-amber-300 font-semibold">
                    Unlocked at {reward.target_count} purchases
                  </p>
                  <p className="text-lg font-bold mt-0.5 flex items-center justify-center gap-2">
                    <Gift className="h-5 w-5 text-amber-600" />
                    {reward.reward_name}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <Button
                onClick={() => {
                  closeCelebration();
                  setQrOpen(true);
                }}
              >
                <QrCode className="h-4 w-4 mr-2" />
                Open My QR to Claim Gift
              </Button>
              <Button variant="ghost" size="sm" onClick={closeCelebration}>
                Awesome, Continue
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Customer QR Modal */}
      <Dialog open={qrOpen} onOpenChange={setQrOpen}>
        <DialogContent className="max-w-sm text-center">
          <DialogHeader>
            <DialogTitle>My Customer QR</DialogTitle>
            <DialogDescription>
              Show this QR code to AgroCrest staff when buying or redeeming an unlocked gift.
            </DialogDescription>
          </DialogHeader>
          {data && (
            <div className="flex flex-col items-center space-y-4 py-2">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="Customer Loyalty QR"
                  className="w-60 h-60 rounded-xl border p-2 bg-white"
                />
              ) : (
                <div className="w-60 h-60 rounded-xl border flex items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              )}
              <div className="w-full space-y-2">
                <p className="font-semibold">{data.customer.name}</p>
                <div className="flex items-center justify-center gap-2">
                  <code className="text-xs bg-muted px-2.5 py-1.5 rounded select-all">
                    {encodeLoyaltyQrValue(data.account.qr_token)}
                  </code>
                  <Button
                    size="icon"
                    variant="outline"
                    className="h-8 w-8"
                    onClick={() => {
                      navigator.clipboard.writeText(encodeLoyaltyQrValue(data.account.qr_token));
                      toast.success("QR code copied");
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={exporting !== null}
                    onClick={() => void handleDownloadCard("png")}
                  >
                    {exporting === "png" ? (
                      <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5 mr-1.5" />
                    )}
                    Save PNG Card
                  </Button>
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    disabled={exporting !== null}
                    onClick={() => void handleDownloadCard("pdf")}
                  >
                    {exporting === "pdf" ? (
                      <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                    ) : (
                      <FileDown className="h-3.5 w-3.5 mr-1.5" />
                    )}
                    Print PDF Card
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
