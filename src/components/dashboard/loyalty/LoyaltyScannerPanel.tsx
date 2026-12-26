import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useBranch } from "@/contexts/BranchContext";
import { logActivity } from "@/lib/activityLogger";
import { formatNaira, type StaffLookupPayload } from "@/lib/loyalty";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Gift,
  Loader2,
  QrCode,
  Search,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";

interface LoyaltyScannerPanelProps {
  allowSearch?: boolean;
  onActionComplete?: () => void;
}

interface SearchMatch {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  customer_type: string;
}

function extractQrToken(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    try {
      const url = new URL(trimmed);
      return url.searchParams.get("qr") || url.searchParams.get("token") || trimmed;
    } catch {
      return trimmed;
    }
  }
  if (trimmed.toUpperCase().startsWith("AC-LOY:")) {
    return trimmed.slice(7).trim();
  }
  return trimmed;
}

function todayLagosDate(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  const d = parts.find((p) => p.type === "day")?.value;
  return `${y}-${m}-${d}`;
}

function diffDays(dateA: string, dateB: string): number {
  return Math.round((Date.parse(`${dateA}T00:00:00Z`) - Date.parse(`${dateB}T00:00:00Z`)) / 86_400_000);
}

async function directRlsLookup(params: {
  qr_token?: string;
  customer_id?: string;
}): Promise<{ payload?: StaffLookupPayload; error?: string }> {
  const { data: userRes } = await supabase.auth.getUser();
  const uid = userRes.user?.id;
  if (!uid) return { error: "Sign in required" };

  const [{ data: roleRows }, { data: canRecordRpc }, { data: canRedeemRpc }] = await Promise.all([
    supabase.from("user_roles").select("role").eq("user_id", uid),
    supabase.rpc("loyalty_can_record_sale"),
    supabase.rpc("loyalty_has_permission", { _redeem: true }),
  ]);

  const roles = (roleRows || []).map((r) => r.role);
  const isAdmin = roles.includes("admin");
  const isWorker = roles.includes("worker");
  const isPartnerOnly = roles.includes("partner") && !isAdmin && !isWorker;
  const canRecord = Boolean(canRecordRpc);
  const canRedeem = Boolean(isAdmin || canRedeemRpc);

  if (!canRecord && !canRedeem) {
    return { error: "You do not have permission to scan or manage loyalty cards" };
  }

  let customerId = params.customer_id ?? null;
  let existingAccount: any = null;

  if (params.qr_token) {
    const token = extractQrToken(params.qr_token);
    const { data: acc } = await supabase
      .from("loyalty_accounts")
      .select("*")
      .eq("qr_token", token)
      .maybeSingle();
    if (!acc) {
      return {
        error: isAdmin || isWorker
          ? "Customer QR code not recognized"
          : "Customer QR lookup requires Edge Function deployment for Partner/Manager accounts.",
      };
    }
    existingAccount = acc;
    customerId = acc.customer_id;
  }

  if (!customerId) return { error: "Customer not found" };

  const { data: customer } = await supabase
    .from("customers")
    .select("id, name, phone, email, customer_type, branch_id, is_active")
    .eq("id", customerId)
    .maybeSingle();

  if (!customer || !customer.is_active) {
    return {
      error: isAdmin || isWorker
        ? "Customer profile is missing or inactive"
        : "Partner/Manager customer lookup requires Edge Function deployment.",
    };
  }

  if (!String(customer.phone ?? "").trim() && !String(customer.email ?? "").trim()) {
    return { error: "Customer needs a phone number or email before using AgroCrest Rewards" };
  }

  if (!existingAccount) {
    const { data: acc } = await supabase
      .from("loyalty_accounts")
      .select("*")
      .eq("customer_id", customer.id)
      .maybeSingle();
    existingAccount = acc;
  }

  const today = todayLagosDate();
  const [{ data: settings }, { data: tiers }, { data: rewards }, { count: todayStamps }, { data: batches }] =
    await Promise.all([
      supabase
        .from("loyalty_settings")
        .select("is_active, max_gap_days, warning_days_before, max_stamps_per_day")
        .maybeSingle(),
      supabase
        .from("loyalty_tiers")
        .select("id, tier_order, target_count, reward_name, reward_description, is_active")
        .eq("is_active", true)
        .order("tier_order", { ascending: true }),
      supabase
        .from("loyalty_rewards")
        .select("id, tier_id, cycle_number, reward_name, target_count, status, unlocked_at, delivered_at")
        .eq("customer_id", customer.id)
        .order("unlocked_at", { ascending: false })
        .limit(30),
      supabase
        .from("loyalty_stamps")
        .select("id", { count: "exact", head: true })
        .eq("customer_id", customer.id)
        .eq("sale_date", today)
        .is("voided_at", null),
      supabase
        .from("livestock_batches")
        .select("id, species, species_type, branch_id")
        .eq("is_active", true)
        .eq("availability_status", "available")
        .order("date_acquired", { ascending: false }),
    ]);

  const maxGap = Number(settings?.max_gap_days ?? 5);
  const maxDaily = Number(settings?.max_stamps_per_day ?? 2);
  const accStatus = (existingAccount?.status ?? "active") as "active" | "broken";
  const currentCount = Number(existingAccount?.current_count ?? 0);
  const lastPurchaseDate = existingAccount?.last_purchase_date ?? null;

  let effectiveStatus: "active" | "broken" = accStatus;
  let daysRemaining: number | null = null;
  if (accStatus === "active" && lastPurchaseDate && currentCount > 0) {
    const gap = diffDays(today, lastPurchaseDate);
    if (gap > maxGap) {
      effectiveStatus = "broken";
      daysRemaining = 0;
    } else {
      daysRemaining = Math.max(0, maxGap - gap);
    }
  }

  const activeTiers = (tiers || []) as StaffLookupPayload["tiers"];
  const nextTier =
    effectiveStatus === "broken"
      ? activeTiers[0] ?? null
      : activeTiers.find((t) => t.target_count > currentCount) ?? null;

  return {
    payload: {
      customer: {
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
        email: customer.email,
        customer_type: customer.customer_type,
        branch_id: customer.branch_id,
      },
      account: {
        id: existingAccount?.id ?? "pending",
        qr_token: existingAccount?.qr_token ?? "",
        cycle_number: Number(existingAccount?.cycle_number ?? 1),
        current_count: currentCount,
        status: accStatus,
        effective_status: effectiveStatus,
        count_before_break: existingAccount?.count_before_break ?? null,
        last_purchase_date: lastPurchaseDate,
        days_remaining: daysRemaining,
        today_stamps: todayStamps ?? 0,
        daily_cap: maxDaily,
      },
      settings: settings ?? null,
      tiers: activeTiers,
      next_tier: nextTier,
      rewards: (rewards || []) as StaffLookupPayload["rewards"],
      permissions: {
        is_admin: isAdmin,
        is_partner_only: isPartnerOnly,
        can_record_sales: canRecord,
        can_redeem_rewards: canRedeem,
        allowed_batches: batches || [],
      },
    },
  };
}

export default function LoyaltyScannerPanel({
  allowSearch = true,
  onActionComplete,
}: LoyaltyScannerPanelProps) {
  const { currentBranchId } = useBranch();
  const [qrInput, setQrInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [matches, setMatches] = useState<SearchMatch[]>([]);
  const [lookingUp, setLookingUp] = useState(false);
  const [scanned, setScanned] = useState<StaffLookupPayload | null>(null);

  // Camera scanner state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  // Sale form state
  const [productName, setProductName] = useState("");
  const [productType, setProductType] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("crates");
  const [pricePerUnit, setPricePerUnit] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<"paid" | "unpaid" | "partial">("paid");
  const [amountPaid, setAmountPaid] = useState("");
  const [batchId, setBatchId] = useState("");
  const [submittingSale, setSubmittingSale] = useState(false);
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [withdrawalAlerts, setWithdrawalAlerts] = useState<any[]>([]);

  const totalAmount = (parseFloat(quantity) || 0) * (parseFloat(pricePerUnit) || 0);

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  useEffect(() => {
    const today = new Date().toISOString().split("T")[0];
    let q = supabase
      .from("livestock_care_logs")
      .select("id, product_name, withdrawal_end_date, livestock_batches(species, species_type)")
      .gte("withdrawal_end_date", today);
    if (currentBranchId) q = q.eq("branch_id", currentBranchId);
    q.then(({ data }) => setWithdrawalAlerts(data || []));
  }, [currentBranchId]);

  const lookupCustomer = useCallback(
    async (params: { qr_token?: string; customer_id?: string }) => {
      setLookingUp(true);
      try {
        const { data, error } = await supabase.functions.invoke("loyalty-staff-lookup", {
          body: params,
        });

        let payload: StaffLookupPayload | null = null;
        if (!error && data && !data.error) {
          payload = data as StaffLookupPayload;
        } else if (data?.error) {
          toast.error(data.error);
          return;
        } else {
          // Edge function not deployed yet — use RLS-protected direct DB lookup for Admin/Workers
          const fallback = await directRlsLookup(params);
          if (fallback.error || !fallback.payload) {
            toast.error(fallback.error || error?.message || "Could not look up customer");
            return;
          }
          payload = fallback.payload;
        }

        setScanned(payload);
        setMatches([]);
        if (payload.permissions.is_partner_only && payload.permissions.allowed_batches.length === 1) {
          setBatchId(payload.permissions.allowed_batches[0].id);
        } else {
          setBatchId("");
        }
      } catch {
        const fallback = await directRlsLookup(params);
        if (fallback.payload) {
          setScanned(fallback.payload);
          setMatches([]);
        } else {
          toast.error(fallback.error || "Lookup request failed");
        }
      } finally {
        setLookingUp(false);
      }
    },
    [],
  );

  const startCamera = async () => {
    setCameraError(null);
    const DetectorCtor = (window as unknown as { BarcodeDetector?: any }).BarcodeDetector;
    if (!DetectorCtor) {
      setCameraError("Live QR scanning is not supported in this browser. Paste or enter the customer's QR code below.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera access is unavailable on this device/context.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setCameraActive(true);

      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 60);

      const detector = new DetectorCtor({ formats: ["qr_code"] });
      scanTimerRef.current = window.setInterval(async () => {
        if (!videoRef.current || videoRef.current.readyState < 2) return;
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes?.length && codes[0].rawValue) {
            const code = String(codes[0].rawValue);
            setQrInput(code);
            stopCamera();
            toast.success("Customer QR scanned!");
            void lookupCustomer({ qr_token: code });
          }
        } catch {
          // ignore frame detection errors
        }
      }, 450);
    } catch {
      stopCamera();
      setCameraError("Camera permission denied. Use the QR code field or customer search instead.");
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q.length < 2) {
      toast.error("Enter at least 2 characters to search");
      return;
    }
    setLookingUp(true);
    try {
      const { data, error } = await supabase.functions.invoke("loyalty-staff-lookup", {
        body: { query: q },
      });
      if (!error && data && !data.error) {
        const found = (data.matches || []) as SearchMatch[];
        setMatches(found);
        if (found.length === 0) toast.info("No matching active customer found");
        return;
      }
      if (data?.error) {
        toast.error(data.error);
        return;
      }

      // Fallback to RLS-protected direct customer search for Admin/Workers
      const { data: rows, error: dbErr } = await supabase
        .from("customers")
        .select("id, name, phone, email, customer_type")
        .eq("is_active", true)
        .or(`name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%`)
        .limit(12);

      if (dbErr) {
        toast.error(dbErr.message || "Search failed");
        return;
      }
      const found = (rows || []) as SearchMatch[];
      setMatches(found);
      if (found.length === 0) toast.info("No matching active customer found");
    } catch {
      toast.error("Search request failed");
    } finally {
      setLookingUp(false);
    }
  };

  const handleRecordSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scanned) return;

    const qty = parseFloat(quantity);
    const price = parseFloat(pricePerUnit);
    if (!productName.trim() || !productType || !(qty > 0) || !(price > 0)) {
      toast.error("Fill in product, quantity, and price per unit");
      return;
    }
    if (scanned.permissions.is_partner_only && !batchId) {
      toast.error("Select one of your assigned batches to record this sale");
      return;
    }

    const total = Math.round(qty * price * 100) / 100;
    let paidAmt = 0;
    if (paymentStatus === "paid") paidAmt = total;
    else if (paymentStatus === "partial") {
      paidAmt = Math.round((parseFloat(amountPaid) || 0) * 100) / 100;
      if (paidAmt <= 0 || paidAmt >= total) {
        toast.error("Partial payment must be greater than 0 and less than total amount");
        return;
      }
    }

    setSubmittingSale(true);
    try {
      const { data: result, error } = await supabase.rpc("loyalty_record_sale_and_stamp", {
        _customer_id: scanned.customer.id,
        _product_name: productName.trim(),
        _product_type: productType,
        _quantity: qty,
        _unit: unit,
        _price_per_unit: price,
        _payment_status: paymentStatus,
        _amount_paid: paidAmt,
        _batch_id: batchId || null,
        _branch_id: currentBranchId || scanned.customer.branch_id || null,
      });

      if (error) {
        toast.error(error.message || "Could not record sale");
        return;
      }

      const res = result as {
        sale_id: string;
        stamp_awarded: boolean;
        daily_limit_reached: boolean;
        new_count: number;
        cycle_number: number;
        newly_unlocked_rewards: { reward_name: string; target_count: number }[];
        customer_email: string | null;
      };

      await logActivity(
        "create",
        "sales",
        res.sale_id,
        {
          product_name: productName.trim(),
          product_type: productType,
          quantity: `${qty} ${unit}`,
          total_amount: total,
          buyer: scanned.customer.name,
          loyalty_stamp_awarded: res.stamp_awarded,
        },
        currentBranchId || scanned.customer.branch_id || undefined,
      );

      if (res.newly_unlocked_rewards?.length) {
        toast.success(
          `Sale recorded! 🎉 Unlocked: ${res.newly_unlocked_rewards.map((r) => r.reward_name).join(", ")}`,
        );
      } else if (res.daily_limit_reached) {
        toast.success("Sale recorded! Daily loyalty stamp limit reached for today.");
      } else if (res.stamp_awarded) {
        toast.success(`Sale recorded & stamped! Progress is now ${res.new_count}.`);
      } else {
        toast.success("Sale recorded!");
      }

      // Send email notification (non-blocking) if customer has email
      if (res.customer_email) {
        supabase.functions
          .invoke("loyalty-notify", {
            body: {
              event: "purchase",
              customer_id: scanned.customer.id,
              sale_id: res.sale_id,
              stamp_awarded: res.stamp_awarded,
              daily_limit_reached: res.daily_limit_reached,
              new_count: res.new_count,
              cycle_number: res.cycle_number,
              newly_unlocked_rewards: res.newly_unlocked_rewards || [],
            },
          })
          .catch(() => {
            // do not interrupt sale flow if SMTP fails
          });
      }

      // Reset sale fields & refresh customer loyalty state
      setProductName("");
      setQuantity("");
      setPricePerUnit("");
      setAmountPaid("");
      setPaymentStatus("paid");
      await lookupCustomer({ customer_id: scanned.customer.id });
      onActionComplete?.();
    } catch {
      toast.error("Failed to record sale");
    } finally {
      setSubmittingSale(false);
    }
  };

  const handleRedeem = async (rewardId: string) => {
    setRedeemingId(rewardId);
    try {
      const { error } = await supabase.rpc("loyalty_redeem_reward", {
        _reward_id: rewardId,
      });
      if (error) {
        toast.error(error.message || "Could not mark reward delivered");
        return;
      }
      toast.success("Gift marked as delivered!");
      if (scanned) {
        await lookupCustomer({ customer_id: scanned.customer.id });
      }
      onActionComplete?.();
    } catch {
      toast.error("Failed to redeem reward");
    } finally {
      setRedeemingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <QrCode className="h-5 w-5 text-primary" />
            Scan Customer QR
          </CardTitle>
          <CardDescription>
            Scan a customer's loyalty QR code to pull up their progress, redeem gifts, and record a qualifying sale.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {!cameraActive ? (
              <Button type="button" variant="outline" onClick={startCamera}>
                <Camera className="h-4 w-4 mr-2" />
                Open Camera Scanner
              </Button>
            ) : (
              <Button type="button" variant="destructive" onClick={stopCamera}>
                <CameraOff className="h-4 w-4 mr-2" />
                Stop Camera
              </Button>
            )}
          </div>

          {cameraError && (
            <p className="text-xs text-amber-600 dark:text-amber-400">{cameraError}</p>
          )}

          {cameraActive && (
            <div className="rounded-xl overflow-hidden border bg-black max-w-sm">
              <video ref={videoRef} className="w-full h-56 object-cover" muted playsInline />
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (qrInput.trim()) void lookupCustomer({ qr_token: qrInput.trim() });
              }}
              className="flex gap-2"
            >
              <Input
                placeholder="Paste or type QR code (AC-LOY:...)"
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
              />
              <Button type="submit" disabled={lookingUp || !qrInput.trim()}>
                {lookingUp ? <Loader2 className="h-4 w-4 animate-spin" /> : "Load QR"}
              </Button>
            </form>

            {allowSearch && (
              <form onSubmit={handleSearch} className="flex gap-2">
                <Input
                  placeholder="Or search customer by name, phone, email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <Button type="submit" variant="secondary" disabled={lookingUp}>
                  <Search className="h-4 w-4 mr-1" />
                  Find
                </Button>
              </form>
            )}
          </div>

          {matches.length > 0 && (
            <div className="border rounded-lg divide-y">
              {matches.map((m) => (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => void lookupCustomer({ customer_id: m.id })}
                  className="w-full text-left px-3 py-2.5 hover:bg-muted/60 flex items-center justify-between gap-2 text-sm"
                >
                  <div>
                    <p className="font-medium">{m.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {[m.phone, m.email].filter(Boolean).join(" · ") || "No contact"}
                    </p>
                  </div>
                  <Badge variant="outline">{m.customer_type}</Badge>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {scanned && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          {/* Customer Record & Rewards */}
          <Card className="lg:col-span-2">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-primary" />
                    {scanned.customer.name}
                  </CardTitle>
                  <CardDescription className="text-xs mt-0.5">
                    Cycle #{scanned.account.cycle_number} ·{" "}
                    {scanned.account.today_stamps}/{scanned.account.daily_cap} stamps used today
                  </CardDescription>
                </div>
                <Badge
                  variant={scanned.account.effective_status === "broken" ? "destructive" : "secondary"}
                >
                  {scanned.account.effective_status === "broken" ? "Streak Broken" : "In Progress"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-3.5 rounded-xl bg-muted/60 border space-y-1">
                <p className="text-xs text-muted-foreground uppercase">Qualifying Purchases</p>
                <p className="text-2xl font-bold">
                  {scanned.account.effective_status === "broken"
                    ? `0 (was ${scanned.account.count_before_break ?? scanned.account.current_count})`
                    : scanned.account.current_count}
                  {scanned.next_tier ? ` / ${scanned.next_tier.target_count}` : ""}
                </p>
                {scanned.next_tier && (
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                    Next gift: <span className="font-medium text-foreground">{scanned.next_tier.reward_name}</span>
                  </p>
                )}
                {scanned.account.days_remaining !== null && scanned.account.effective_status === "active" && (
                  <p className="text-xs text-muted-foreground">
                    Streak window: {scanned.account.days_remaining} day(s) left
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase text-muted-foreground flex items-center gap-1.5">
                  <Gift className="h-3.5 w-3.5" />
                  Unlocked & Redeemed Gifts
                </p>
                {scanned.rewards.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No unlocked gifts yet.</p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {scanned.rewards.map((r) => (
                      <div
                        key={r.id}
                        className="p-2.5 rounded-lg border flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <p className="font-semibold">{r.reward_name}</p>
                          <p className="text-muted-foreground">
                            Cycle #{r.cycle_number} · Target {r.target_count}
                          </p>
                        </div>
                        {r.status === "unlocked" && scanned.permissions.can_redeem_rewards ? (
                          <Button
                            size="sm"
                            className="h-7 text-xs"
                            disabled={redeemingId === r.id}
                            onClick={() => void handleRedeem(r.id)}
                          >
                            {redeemingId === r.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              "Mark Delivered"
                            )}
                          </Button>
                        ) : (
                          <Badge variant={r.status === "delivered" ? "default" : "secondary"}>
                            {r.status === "delivered" ? (
                              <span className="flex items-center gap-1">
                                <CheckCircle2 className="h-3 w-3" /> Delivered
                              </span>
                            ) : (
                              "Unlocked"
                            )}
                          </Badge>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Record Qualifying Sale (normal sales_records flow) */}
          <Card className="lg:col-span-3">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Record Purchase & Stamp</CardTitle>
              <CardDescription className="text-xs">
                Saves directly to Farm Sales (`sales_records`) and updates {scanned.customer.name}'s loyalty streak.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!scanned.permissions.can_record_sales ? (
                <p className="text-sm text-muted-foreground">
                  Your account is authorized to verify/redeem gifts only, not record sales.
                </p>
              ) : (
                <form onSubmit={handleRecordSale} className="space-y-3.5">
                  {withdrawalAlerts.length > 0 && (
                    <div className="p-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-xs flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        {withdrawalAlerts.length} batch(es) currently under drug withdrawal — ensure products sold are safe.
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="loy-product-name">Product Name *</Label>
                      <Input
                        id="loy-product-name"
                        placeholder="e.g. Fresh Eggs"
                        value={productName}
                        onChange={(e) => setProductName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="loy-product-type">Product Type *</Label>
                      <select
                        id="loy-product-type"
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={productType}
                        onChange={(e) => setProductType(e.target.value)}
                        required
                      >
                        <option value="">Select type</option>
                        <option value="Eggs">Eggs</option>
                        <option value="Chicken">Chicken</option>
                        <option value="Goat">Goat</option>
                        <option value="Goat Meat">Goat Meat</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="loy-qty">Quantity *</Label>
                      <Input
                        id="loy-qty"
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="loy-unit">Unit *</Label>
                      <select
                        id="loy-unit"
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={unit}
                        onChange={(e) => setUnit(e.target.value)}
                        required
                      >
                        <option value="crates">Crates</option>
                        <option value="kg">Kg</option>
                        <option value="birds">Birds</option>
                        <option value="pieces">Pieces</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="loy-price">Unit Price (₦) *</Label>
                      <Input
                        id="loy-price"
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={pricePerUnit}
                        onChange={(e) => setPricePerUnit(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="loy-payment">Payment Status</Label>
                      <select
                        id="loy-payment"
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={paymentStatus}
                        onChange={(e) => setPaymentStatus(e.target.value as "paid" | "unpaid" | "partial")}
                      >
                        <option value="paid">Paid</option>
                        <option value="unpaid">Unpaid (Credit)</option>
                        <option value="partial">Partial Payment</option>
                      </select>
                    </div>

                    {scanned.permissions.allowed_batches.length > 0 && (
                      <div className="space-y-1.5">
                        <Label htmlFor="loy-batch">
                          Batch {scanned.permissions.is_partner_only ? "*" : "(optional)"}
                        </Label>
                        <select
                          id="loy-batch"
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                          value={batchId}
                          onChange={(e) => setBatchId(e.target.value)}
                          required={scanned.permissions.is_partner_only}
                        >
                          {!scanned.permissions.is_partner_only && <option value="">General farm sale</option>}
                          {scanned.permissions.allowed_batches.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.species} {b.species_type ? `(${b.species_type})` : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  {paymentStatus === "partial" && (
                    <div className="space-y-1.5">
                      <Label htmlFor="loy-paid-amt">Amount Paid (₦)</Label>
                      <Input
                        id="loy-paid-amt"
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={amountPaid}
                        onChange={(e) => setAmountPaid(e.target.value)}
                        required
                      />
                    </div>
                  )}

                  <div className="p-3 rounded-lg bg-muted flex items-center justify-between">
                    <span className="text-sm font-medium">Total Sale Amount</span>
                    <span className="text-xl font-bold text-primary">{formatNaira(totalAmount)}</span>
                  </div>

                  <Button type="submit" className="w-full" disabled={submittingSale}>
                    {submittingSale && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    Record Qualifying Purchase
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
