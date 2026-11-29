import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import LoyaltyScannerPanel from "@/components/dashboard/loyalty/LoyaltyScannerPanel";
import { type LoyaltySettings, type LoyaltyTier } from "@/lib/loyalty";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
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
  Award,
  Bell,
  CheckCircle2,
  Gift,
  History,
  Loader2,
  Mail,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";

interface MemberRow {
  id: string;
  customer_id: string;
  qr_token: string;
  cycle_number: number;
  current_count: number;
  status: "active" | "broken";
  last_purchase_date: string | null;
  broken_at: string | null;
  count_before_break: number | null;
  customers: {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
    customer_type: string;
  } | null;
}

interface StaffRow {
  user_id: string;
  role: string;
  name: string;
  email: string;
  can_record_sales: boolean;
  can_redeem_rewards: boolean;
}

interface AuditRow {
  id: string;
  action: string;
  created_at: string;
  details: Record<string, unknown>;
  customers?: { name: string } | null;
}

interface RewardRow {
  id: string;
  customer_id: string;
  cycle_number: number;
  reward_name: string;
  target_count: number;
  status: "unlocked" | "delivered";
  unlocked_at: string;
  delivered_at: string | null;
  customers?: { name: string } | null;
}

export default function RewardsTab() {
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<LoyaltySettings>({
    is_active: true,
    max_gap_days: 5,
    warning_days_before: 1,
    max_stamps_per_day: 2,
  });
  const [tiers, setTiers] = useState<LoyaltyTier[]>([]);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [rewards, setRewards] = useState<RewardRow[]>([]);
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [memberSearch, setMemberSearch] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [checkingStreaks, setCheckingStreaks] = useState(false);

  // Tier modal
  const [tierDialogOpen, setTierDialogOpen] = useState(false);
  const [editingTier, setEditingTier] = useState<LoyaltyTier | null>(null);
  const [tierForm, setTierForm] = useState({
    tier_order: "1",
    target_count: "10",
    reward_name: "",
    reward_description: "",
  });
  const [savingTier, setSavingTier] = useState(false);

  // Action busy states
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [
        { data: cfg },
        { data: tierRows },
        { data: memberRows },
        { data: rewardRows },
        { data: roleRows },
        { data: permRows },
        { data: auditRows },
      ] = await Promise.all([
        supabase.from("loyalty_settings").select("*").maybeSingle(),
        supabase.from("loyalty_tiers").select("*").order("tier_order", { ascending: true }),
        supabase
          .from("loyalty_accounts")
          .select("*, customers(id, name, phone, email, customer_type)")
          .order("updated_at", { ascending: false }),
        supabase
          .from("loyalty_rewards")
          .select("*, customers(name)")
          .order("unlocked_at", { ascending: false })
          .limit(100),
        supabase
          .from("user_roles")
          .select("user_id, role, profiles!inner(id, name, email)")
          .in("role", ["farm_manager", "partner"]),
        supabase.from("loyalty_staff_permissions").select("*"),
        supabase
          .from("loyalty_audit_logs")
          .select("id, action, created_at, details, customers(name)")
          .order("created_at", { ascending: false })
          .limit(50),
      ]);

      if (cfg) setSettings(cfg as LoyaltySettings);
      setTiers((tierRows || []) as LoyaltyTier[]);
      setMembers((memberRows || []) as unknown as MemberRow[]);
      setRewards((rewardRows || []) as unknown as RewardRow[]);
      setLogs((auditRows || []) as unknown as AuditRow[]);

      const permMap = new Map(
        (permRows || []).map((p) => [p.user_id, p]),
      );
      const combinedStaff: StaffRow[] = (roleRows || []).map((r: any) => {
        const p = permMap.get(r.user_id);
        return {
          user_id: r.user_id,
          role: r.role,
          name: r.profiles?.name || r.profiles?.email || "Staff",
          email: r.profiles?.email || "",
          can_record_sales: Boolean(p?.can_record_sales),
          can_redeem_rewards: Boolean(p?.can_redeem_rewards),
        };
      });
      setStaff(combinedStaff);
    } catch {
      toast.error("Failed to load AgroCrest Rewards data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const stats = useMemo(() => {
    const broken = members.filter((m) => m.status === "broken").length;
    const unlocked = rewards.filter((r) => r.status === "unlocked").length;
    const delivered = rewards.filter((r) => r.status === "delivered").length;
    return {
      totalMembers: members.length,
      active: members.length - broken,
      broken,
      unlocked,
      delivered,
    };
  }, [members, rewards]);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return members;
    return members.filter((m) => {
      const name = (m.customers?.name || "").toLowerCase();
      const phone = (m.customers?.phone || "").toLowerCase();
      const email = (m.customers?.email || "").toLowerCase();
      return name.includes(q) || phone.includes(q) || email.includes(q);
    });
  }, [members, memberSearch]);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings.id) return;
    if (settings.warning_days_before >= settings.max_gap_days) {
      toast.error("Warning days before break must be less than max gap days");
      return;
    }
    setSavingSettings(true);
    const { data: userData } = await supabase.auth.getUser();
    const { error } = await supabase
      .from("loyalty_settings")
      .update({
        is_active: settings.is_active,
        max_gap_days: Number(settings.max_gap_days),
        warning_days_before: Number(settings.warning_days_before),
        max_stamps_per_day: Number(settings.max_stamps_per_day),
        updated_by: userData.user?.id ?? null,
      })
      .eq("id", settings.id);

    setSavingSettings(false);
    if (error) {
      toast.error(error.message || "Could not save settings");
    } else {
      toast.success("Loyalty settings updated");
      void loadAll();
    }
  };

  const openNewTier = () => {
    setEditingTier(null);
    const nextOrder = tiers.length ? Math.max(...tiers.map((t) => t.tier_order)) + 1 : 1;
    const nextTarget = tiers.length ? Math.max(...tiers.map((t) => t.target_count)) + 15 : 10;
    setTierForm({
      tier_order: String(nextOrder),
      target_count: String(nextTarget),
      reward_name: "",
      reward_description: "",
    });
    setTierDialogOpen(true);
  };

  const openEditTier = (t: LoyaltyTier) => {
    setEditingTier(t);
    setTierForm({
      tier_order: String(t.tier_order),
      target_count: String(t.target_count),
      reward_name: t.reward_name,
      reward_description: t.reward_description || "",
    });
    setTierDialogOpen(true);
  };

  const saveTier = async (e: React.FormEvent) => {
    e.preventDefault();
    const order = parseInt(tierForm.tier_order, 10);
    const target = parseInt(tierForm.target_count, 10);
    if (!(order >= 1) || !(target >= 1) || !tierForm.reward_name.trim()) {
      toast.error("Enter valid tier order, target purchases, and gift name");
      return;
    }
    setSavingTier(true);
    const payload = {
      tier_order: order,
      target_count: target,
      reward_name: tierForm.reward_name.trim(),
      reward_description: tierForm.reward_description.trim() || null,
    };

    const { error } = editingTier
      ? await supabase.from("loyalty_tiers").update(payload).eq("id", editingTier.id)
      : await supabase.from("loyalty_tiers").insert(payload);

    setSavingTier(false);
    if (error) {
      toast.error(error.message || "Could not save tier");
    } else {
      toast.success(editingTier ? "Milestone updated" : "Milestone added");
      setTierDialogOpen(false);
      void loadAll();
    }
  };

  const toggleTierActive = async (t: LoyaltyTier) => {
    const { error } = await supabase
      .from("loyalty_tiers")
      .update({ is_active: !t.is_active })
      .eq("id", t.id);
    if (error) toast.error("Failed to update tier");
    else void loadAll();
  };

  const handleRestoreStreak = async (accountId: string) => {
    const note = window.prompt("Optional note for restoring this streak:") ?? "";
    setBusyId(accountId);
    const { error } = await supabase.rpc("loyalty_restore_streak", {
      _account_id: accountId,
      _note: note.trim() || null,
    });
    setBusyId(null);
    if (error) toast.error(error.message || "Could not restore streak");
    else {
      toast.success("Streak restored!");
      void loadAll();
    }
  };

  const handleResetCycle = async (accountId: string, customerName: string) => {
    if (!window.confirm(`Reset ${customerName}'s loyalty count back to 0 (new cycle)?`)) return;
    setBusyId(accountId);
    const { error } = await supabase.rpc("loyalty_reset_cycle", {
      _account_id: accountId,
      _note: "Admin manual reset",
    });
    setBusyId(null);
    if (error) toast.error(error.message || "Could not reset cycle");
    else {
      toast.success("Customer loyalty count reset to 0");
      void loadAll();
    }
  };

  const handleRedeem = async (rewardId: string) => {
    setBusyId(rewardId);
    const { error } = await supabase.rpc("loyalty_redeem_reward", { _reward_id: rewardId });
    setBusyId(null);
    if (error) toast.error(error.message || "Failed to mark gift delivered");
    else {
      toast.success("Gift marked as delivered");
      void loadAll();
    }
  };

  const sendWelcome = async (customerId: string) => {
    setBusyId(customerId);
    try {
      const { data, error } = await supabase.functions.invoke("loyalty-notify", {
        body: { event: "welcome", customer_id: customerId },
      });
      if (error || data?.error) toast.error(data?.error || error?.message || "Email failed");
      else if (data?.sent === false) toast.info("Customer does not have a valid email address");
      else toast.success("Welcome email sent!");
    } finally {
      setBusyId(null);
    }
  };

  const runStreakCheck = async () => {
    setCheckingStreaks(true);
    try {
      const { data, error } = await supabase.functions.invoke("loyalty-streak-check", {
        body: {},
      });
      if (error || data?.error) {
        toast.error(data?.error || error?.message || "Streak check failed");
        return;
      }
      toast.success(
        `Checked ${data.checked} active streaks: ${data.warned_count} reminder(s) sent, ${data.broken_count} marked broken.`,
      );
      void loadAll();
    } finally {
      setCheckingStreaks(false);
    }
  };

  const updateStaffPerm = async (
    row: StaffRow,
    field: "can_record_sales" | "can_redeem_rewards",
    value: boolean,
  ) => {
    const nextRecord = field === "can_record_sales" ? value : row.can_record_sales;
    const nextRedeem = field === "can_redeem_rewards" ? value : row.can_redeem_rewards;

    const { error } = await supabase.from("loyalty_staff_permissions").upsert({
      user_id: row.user_id,
      can_record_sales: nextRecord,
      can_redeem_rewards: nextRedeem,
    });

    if (error) {
      toast.error(error.message || "Could not update permission");
    } else {
      toast.success(`Updated permissions for ${row.name}`);
      setStaff((prev) =>
        prev.map((s) =>
          s.user_id === row.user_id
            ? { ...s, can_record_sales: nextRecord, can_redeem_rewards: nextRedeem }
            : s,
        ),
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Header */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Members</p>
            <p className="text-2xl font-bold">{stats.totalMembers}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Active Streaks</p>
            <p className="text-2xl font-bold text-emerald-600">{stats.active}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Broken Streaks</p>
            <p className="text-2xl font-bold text-amber-600">{stats.broken}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Pending Gifts</p>
            <p className="text-2xl font-bold text-primary">{stats.unlocked}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Delivered Gifts</p>
            <p className="text-2xl font-bold">{stats.delivered}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="scan">
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="scan" className="gap-1.5">
            <QrCode className="h-4 w-4" /> Scan & Record
          </TabsTrigger>
          <TabsTrigger value="members" className="gap-1.5">
            <Users className="h-4 w-4" /> Members & Streaks
          </TabsTrigger>
          <TabsTrigger value="gifts" className="gap-1.5">
            <Gift className="h-4 w-4" /> Unlocked Gifts ({stats.unlocked})
          </TabsTrigger>
          <TabsTrigger value="config" className="gap-1.5">
            <Settings className="h-4 w-4" /> Tiers & Rules
          </TabsTrigger>
          <TabsTrigger value="staff" className="gap-1.5">
            <ShieldCheck className="h-4 w-4" /> Staff Access
          </TabsTrigger>
          <TabsTrigger value="audit" className="gap-1.5">
            <History className="h-4 w-4" /> Audit Log
          </TabsTrigger>
        </TabsList>

        <TabsContent value="scan" className="mt-4">
          <LoyaltyScannerPanel allowSearch={true} onActionComplete={loadAll} />
        </TabsContent>

        <TabsContent value="members" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="text-base">Loyalty Members & Streaks</CardTitle>
                <CardDescription>
                  Restore broken streaks, reset counts to cycle 1, or send welcome emails.
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={runStreakCheck}
                  disabled={checkingStreaks}
                >
                  {checkingStreaks ? (
                    <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                  ) : (
                    <Bell className="h-4 w-4 mr-1.5" />
                  )}
                  Run Streak Check & Emails
                </Button>
                <Button variant="ghost" size="sm" onClick={() => void loadAll()} disabled={loading}>
                  <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input
                placeholder="Filter members by name, phone, or email..."
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
              />
              {filteredMembers.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">
                  No loyalty accounts yet. Customers are enrolled automatically on first QR scan or self-signup at `/rewards`.
                </p>
              ) : (
                <div className="divide-y border rounded-lg">
                  {filteredMembers.map((m) => (
                    <div
                      key={m.id}
                      className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm">
                            {m.customers?.name || "Customer"}
                          </span>
                          <Badge variant={m.status === "broken" ? "destructive" : "secondary"}>
                            {m.status === "broken"
                              ? `Broken (was ${m.count_before_break ?? m.current_count})`
                              : `${m.current_count} stamps`}
                          </Badge>
                          <Badge variant="outline">Cycle #{m.cycle_number}</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {[m.customers?.phone, m.customers?.email].filter(Boolean).join(" · ") || "No contact"}
                          {m.last_purchase_date ? ` · Last purchase: ${m.last_purchase_date}` : ""}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {m.customers?.email && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === m.customer_id}
                            onClick={() => void sendWelcome(m.customer_id)}
                          >
                            <Mail className="h-3.5 w-3.5 mr-1" />
                            Welcome Email
                          </Button>
                        )}
                        {m.status === "broken" && (
                          <Button
                            size="sm"
                            variant="default"
                            disabled={busyId === m.id}
                            onClick={() => void handleRestoreStreak(m.id)}
                          >
                            <AlertTriangle className="h-3.5 w-3.5 mr-1" />
                            Restore Streak
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busyId === m.id}
                          onClick={() => void handleResetCycle(m.id, m.customers?.name || "customer")}
                        >
                          <RotateCcw className="h-3.5 w-3.5 mr-1" />
                          Reset Count
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="gifts" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Unlocked & Delivered Gifts</CardTitle>
              <CardDescription>Verify and mark customer gifts as delivered.</CardDescription>
            </CardHeader>
            <CardContent>
              {rewards.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No gifts unlocked yet.</p>
              ) : (
                <div className="divide-y border rounded-lg">
                  {rewards.map((r) => (
                    <div key={r.id} className="p-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-sm">
                          {r.reward_name} · <span className="text-primary">{r.customers?.name || "Customer"}</span>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Cycle #{r.cycle_number} · Milestone {r.target_count} · Unlocked{" "}
                          {new Date(r.unlocked_at).toLocaleDateString()}
                        </p>
                      </div>
                      {r.status === "unlocked" ? (
                        <Button
                          size="sm"
                          disabled={busyId === r.id}
                          onClick={() => void handleRedeem(r.id)}
                        >
                          Mark Delivered
                        </Button>
                      ) : (
                        <Badge>
                          <CheckCircle2 className="h-3 w-3 mr-1" /> Delivered
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="config" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Streak & Daily Cap Rules</CardTitle>
              <CardDescription>Configure how long a customer can go between purchases and daily limits.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={saveSettings} className="space-y-4">
                <div className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <p className="font-medium text-sm">Enable AgroCrest Rewards</p>
                    <p className="text-xs text-muted-foreground">
                      When paused, sales still save normally without awarding loyalty stamps.
                    </p>
                  </div>
                  <Switch
                    checked={settings.is_active}
                    onCheckedChange={(v) => setSettings((s) => ({ ...s, is_active: v }))}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="max-gap">Max Days Without Buying (Streak Break)</Label>
                    <Input
                      id="max-gap"
                      type="number"
                      min={1}
                      value={settings.max_gap_days}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, max_gap_days: parseInt(e.target.value, 10) || 1 }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="warn-days">Warn Customer (Days Before Break)</Label>
                    <Input
                      id="warn-days"
                      type="number"
                      min={0}
                      value={settings.warning_days_before}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          warning_days_before: parseInt(e.target.value, 10) || 0,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="daily-cap">Max Qualifying Sales Per Day</Label>
                    <Input
                      id="daily-cap"
                      type="number"
                      min={1}
                      value={settings.max_stamps_per_day}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          max_stamps_per_day: parseInt(e.target.value, 10) || 1,
                        }))
                      }
                    />
                  </div>
                </div>
                <Button type="submit" disabled={savingSettings}>
                  {savingSettings && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Save Rules
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Award className="h-4 w-4 text-primary" />
                  Continuous Reward Milestones
                </CardTitle>
                <CardDescription>
                  Set cumulative purchase milestones (e.g. 10, 25, 40, 70) and the gift unlocked at each tier.
                </CardDescription>
              </div>
              <Button size="sm" onClick={openNewTier}>
                <Plus className="h-4 w-4 mr-1" /> Add Tier
              </Button>
            </CardHeader>
            <CardContent>
              <div className="divide-y border rounded-lg">
                {tiers.map((t) => (
                  <div key={t.id} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm">
                        Tier {t.tier_order} · {t.target_count} purchases → {t.reward_name}
                      </p>
                      {t.reward_description && (
                        <p className="text-xs text-muted-foreground">{t.reward_description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <Switch checked={t.is_active} onCheckedChange={() => void toggleTierActive(t)} />
                      <Button size="sm" variant="outline" onClick={() => openEditTier(t)}>
                        Edit
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="staff" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Manager & Partner Loyalty Access</CardTitle>
              <CardDescription>
                Grant selected Farm Managers or Partners permission to scan customer QR codes, record qualifying sales, or mark gifts delivered. (Partners remain restricted to their assigned batches.)
              </CardDescription>
            </CardHeader>
            <CardContent>
              {staff.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">
                  No Farm Managers or Partners found yet.
                </p>
              ) : (
                <div className="divide-y border rounded-lg">
                  {staff.map((s) => (
                    <div key={s.user_id} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-sm">{s.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {s.email} · <Badge variant="outline" className="text-[10px]">{s.role}</Badge>
                        </p>
                      </div>
                      <div className="flex items-center gap-5">
                        <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                          <Switch
                            checked={s.can_record_sales}
                            onCheckedChange={(v) => void updateStaffPerm(s, "can_record_sales", v)}
                          />
                          Record Sales
                        </label>
                        <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                          <Switch
                            checked={s.can_redeem_rewards}
                            onCheckedChange={(v) => void updateStaffPerm(s, "can_redeem_rewards", v)}
                          />
                          Redeem Gifts
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="audit" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Loyalty Audit Trail</CardTitle>
              <CardDescription>Recent streak breaks, restores, resets, redemptions, and permission updates.</CardDescription>
            </CardHeader>
            <CardContent>
              {logs.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No audit entries yet.</p>
              ) : (
                <div className="divide-y border rounded-lg">
                  {logs.map((l) => (
                    <div key={l.id} className="p-3 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <Badge variant="outline" className="mr-2">{l.action}</Badge>
                        <span className="font-medium">{l.customers?.name || "System"}</span>
                      </div>
                      <span className="text-muted-foreground">
                        {new Date(l.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={tierDialogOpen} onOpenChange={setTierDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingTier ? "Edit Milestone Tier" : "Add Milestone Tier"}</DialogTitle>
            <DialogDescription>
              Define the cumulative qualifying purchases needed to unlock this gift.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={saveTier} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="tier-order">Tier Order</Label>
                <Input
                  id="tier-order"
                  type="number"
                  min={1}
                  value={tierForm.tier_order}
                  onChange={(e) => setTierForm((p) => ({ ...p, tier_order: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tier-target">Target Purchases</Label>
                <Input
                  id="tier-target"
                  type="number"
                  min={1}
                  value={tierForm.target_count}
                  onChange={(e) => setTierForm((p) => ({ ...p, target_count: e.target.value }))}
                  required
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tier-name">Gift Name *</Label>
              <Input
                id="tier-name"
                placeholder="e.g. Free crate of eggs"
                value={tierForm.reward_name}
                onChange={(e) => setTierForm((p) => ({ ...p, reward_name: e.target.value }))}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tier-desc">Description (optional)</Label>
              <Input
                id="tier-desc"
                placeholder="Shown to customers on their Loyalty Book"
                value={tierForm.reward_description}
                onChange={(e) => setTierForm((p) => ({ ...p, reward_description: e.target.value }))}
              />
            </div>
            <Button type="submit" className="w-full" disabled={savingTier}>
              {savingTier && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Save Milestone
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
