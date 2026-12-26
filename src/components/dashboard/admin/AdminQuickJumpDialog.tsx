import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Layers, Search, Users, Compass } from "lucide-react";
import type { AdminTabKey } from "./AdminSidebar";
import { getBatchDisplayName } from "@/lib/batchName";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tabTitles: Record<AdminTabKey, string>;
  onSelectTab: (tab: AdminTabKey) => void;
  branchId: string | null;
}

const DIRECT_ROUTES = [
  { label: "Farm Summary Page", path: "/farm-summary" },
  { label: "Analytics Page", path: "/analytics" },
  { label: "Public Farm Shop", path: "/shop" },
  { label: "AgroCrest Rewards", path: "/rewards" },
  { label: "My Profile", path: "/profile" },
];

export default function AdminQuickJumpDialog({
  open,
  onOpenChange,
  tabTitles,
  onSelectTab,
  branchId,
}: Props) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [batches, setBatches] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    let cancelled = false;
    (async () => {
      let bq = supabase
        .from("livestock_batches")
        .select("id, name, species, species_type, current_quantity, is_active")
        .order("created_at", { ascending: false })
        .limit(25);
      let cq = supabase
        .from("customers")
        .select("id, name, phone")
        .eq("is_active", true)
        .order("name")
        .limit(30);
      if (branchId) {
        bq = bq.eq("branch_id", branchId);
        cq = cq.eq("branch_id", branchId);
      }
      const [bRes, cRes] = await Promise.all([bq, cq]);
      if (!cancelled) {
        setBatches(bRes.data || []);
        setCustomers(cRes.data || []);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, branchId]);

  const q = query.trim().toLowerCase();

  const matchingTabs = useMemo(() => {
    const entries = Object.entries(tabTitles) as Array<[AdminTabKey, string]>;
    if (!q) return entries.slice(0, 10);
    return entries.filter(
      ([key, label]) => label.toLowerCase().includes(q) || key.toLowerCase().includes(q)
    );
  }, [tabTitles, q]);

  const matchingBatches = useMemo(() => {
    if (!q) return batches.slice(0, 4);
    return batches
      .filter((b) =>
        [getBatchDisplayName(b), b.species, b.species_type]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 6);
  }, [batches, q]);

  const matchingCustomers = useMemo(() => {
    if (!q) return [];
    return customers
      .filter((c) =>
        [c.name, c.phone].filter(Boolean).join(" ").toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [customers, q]);

  const matchingRoutes = useMemo(() => {
    if (!q) return DIRECT_ROUTES.slice(0, 3);
    return DIRECT_ROUTES.filter(
      (r) => r.label.toLowerCase().includes(q) || r.path.toLowerCase().includes(q)
    );
  }, [q]);

  const jumpToTab = (tab: AdminTabKey) => {
    onSelectTab(tab);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg p-0 gap-0 overflow-hidden rounded-[22px]">
        <DialogHeader className="sr-only">
          <DialogTitle>Quick Jump Search</DialogTitle>
        </DialogHeader>
        <div className="flex items-center gap-2 border-b px-4 py-3">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to any section, batch, or customer…"
            className="border-0 shadow-none focus-visible:ring-0 h-8 px-0 text-sm"
          />
          <kbd className="hidden sm:inline-flex items-center rounded border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
            ESC
          </kbd>
        </div>

        <div className="max-h-[65dvh] overflow-y-auto p-3 space-y-4">
          {matchingTabs.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] font-medium text-muted-foreground px-2 flex items-center gap-1.5">
                <Compass className="h-3 w-3" /> Sections
              </p>
              <div className="space-y-0.5">
                {matchingTabs.map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => jumpToTab(key)}
                    className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-sm hover:bg-muted/70 transition text-left"
                  >
                    <span className="font-medium">{label}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchingBatches.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] font-medium text-muted-foreground px-2 flex items-center gap-1.5">
                <Layers className="h-3 w-3" /> Livestock Batches
              </p>
              <div className="space-y-0.5">
                {matchingBatches.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => jumpToTab("intake")}
                    className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-sm hover:bg-muted/70 transition text-left gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-medium truncate">{getBatchDisplayName(b)}</p>
                      <p className="text-[11px] text-muted-foreground capitalize">
                        {b.species_type || b.species} · {b.current_quantity} alive
                      </p>
                    </div>
                    <Badge variant={b.is_active ? "secondary" : "outline"} className="text-[10px] shrink-0">
                      {b.is_active ? "Active" : "Closed"}
                    </Badge>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchingCustomers.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] font-medium text-muted-foreground px-2 flex items-center gap-1.5">
                <Users className="h-3 w-3" /> Customers
              </p>
              <div className="space-y-0.5">
                {matchingCustomers.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => jumpToTab("customers")}
                    className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-sm hover:bg-muted/70 transition text-left"
                  >
                    <span className="font-medium truncate">{c.name}</span>
                    <span className="text-xs text-muted-foreground">{c.phone || ""}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchingRoutes.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] font-medium text-muted-foreground px-2">Pages</p>
              <div className="space-y-0.5">
                {matchingRoutes.map((r) => (
                  <button
                    key={r.path}
                    type="button"
                    onClick={() => {
                      onOpenChange(false);
                      navigate(r.path);
                    }}
                    className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-sm hover:bg-muted/70 transition text-left"
                  >
                    <span>{r.label}</span>
                    <span className="text-xs text-muted-foreground">{r.path}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchingTabs.length === 0 &&
            matchingBatches.length === 0 &&
            matchingCustomers.length === 0 &&
            matchingRoutes.length === 0 && (
              <p className="py-8 text-center text-xs text-muted-foreground">
                No matching sections, batches, or customers.
              </p>
            )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
