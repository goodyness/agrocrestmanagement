import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, Scale } from "lucide-react";
import { getBatchDisplayName } from "@/lib/batchName";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  batches: any[];
}

interface BatchMetrics {
  id: string;
  name: string;
  speciesLabel: string;
  initialCount: number;
  currentCount: number;
  ageWeeks: number;
  isActive: boolean;
  totalMortality: number;
  mortalityPct: number;
  totalExpenses: number;
  purchaseCost: number;
  totalInvested: number;
  costPerBird: number;
  totalSales: number;
  netProfit: number;
  totalCrates: number;
  avgLayRate: number | null;
}

export default function BatchComparisonModal({ open, onOpenChange, batches }: Props) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [metrics, setMetrics] = useState<BatchMetrics[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open && selectedIds.length === 0 && batches.length >= 2) {
      setSelectedIds(batches.slice(0, Math.min(3, batches.length)).map((b) => b.id));
    }
  }, [open, batches, selectedIds.length]);

  const toggleId = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  useEffect(() => {
    if (!open || selectedIds.length === 0) {
      setMetrics([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    Promise.all([
      supabase.from("mortality_records").select("batch_id, quantity_dead").in("batch_id", selectedIds),
      supabase.from("miscellaneous_expenses").select("batch_id, amount").in("batch_id", selectedIds),
      supabase.from("batch_sales").select("batch_id, total_amount").in("batch_id", selectedIds),
      supabase.from("batch_egg_production").select("batch_id, crates, pieces, birds_at_record").in("batch_id", selectedIds),
    ]).then(([mortRes, expRes, saleRes, eggRes]) => {
      if (cancelled) return;
      const mortRows = mortRes.data || [];
      const expRows = expRes.data || [];
      const saleRows = saleRes.data || [];
      const eggRows = eggRes.data || [];

      const computed: BatchMetrics[] = selectedIds
        .map((id) => batches.find((b) => b.id === id))
        .filter(Boolean)
        .map((b: any) => {
          const initialCount = Number(b.quantity || 0);
          const currentCount = Number(b.current_quantity || 0);
          const totalMortality = mortRows
            .filter((r: any) => r.batch_id === b.id)
            .reduce((s: number, r: any) => s + Number(r.quantity_dead || 0), 0);
          const totalExpenses = expRows
            .filter((r: any) => r.batch_id === b.id)
            .reduce((s: number, r: any) => s + Number(r.amount || 0), 0);
          const purchaseCost = Number(b.total_cost || 0);
          const totalInvested = purchaseCost + totalExpenses;
          const totalSales = saleRows
            .filter((r: any) => r.batch_id === b.id)
            .reduce((s: number, r: any) => s + Number(r.total_amount || 0), 0);
          const bEggs = eggRows.filter((r: any) => r.batch_id === b.id);
          const totalPieces = bEggs.reduce(
            (s: number, r: any) => s + Number(r.crates || 0) * 30 + Number(r.pieces || 0),
            0
          );
          const rates = bEggs
            .map((r: any) => {
              const birds = Number(r.birds_at_record || currentCount || 0);
              const eggs = Number(r.crates || 0) * 30 + Number(r.pieces || 0);
              return birds > 0 ? (eggs / birds) * 100 : null;
            })
            .filter((v): v is number => v !== null);

          return {
            id: b.id,
            name: getBatchDisplayName(b),
            speciesLabel: b.species_type || b.species || "Livestock",
            initialCount,
            currentCount,
            ageWeeks: Number(b.age_weeks || 0),
            isActive: Boolean(b.is_active),
            totalMortality,
            mortalityPct: initialCount > 0 ? (totalMortality / initialCount) * 100 : 0,
            totalExpenses,
            purchaseCost,
            totalInvested,
            costPerBird: currentCount > 0 ? Math.round(totalInvested / currentCount) : 0,
            totalSales,
            netProfit: totalSales - totalInvested,
            totalCrates: Math.round((totalPieces / 30) * 10) / 10,
            avgLayRate: rates.length ? rates.reduce((a, c) => a + c, 0) / rates.length : null,
          };
        });

      setMetrics(computed);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [open, selectedIds, batches]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90dvh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Scale className="h-5 w-5 text-primary" /> Compare Batches
          </DialogTitle>
          <DialogDescription>
            Select up to 3 batches to compare mortality, lay performance, cost per animal, and net return side by side.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-2 py-2 border-b">
          {batches.map((b) => {
            const checked = selectedIds.includes(b.id);
            return (
              <label
                key={b.id}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs cursor-pointer transition ${
                  checked ? "border-primary bg-primary/10 text-primary font-medium" : "border-border bg-muted/40"
                }`}
              >
                <Checkbox checked={checked} onCheckedChange={() => toggleId(b.id)} />
                <span className="truncate max-w-[180px]">{getBatchDisplayName(b)}</span>
              </label>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto pt-2">
          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading comparison metrics…
            </div>
          ) : metrics.length < 2 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Select at least 2 batches above to compare.
            </p>
          ) : (
            <div className={`grid grid-cols-1 ${metrics.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3"} gap-3`}>
              {metrics.map((m) => (
                <div key={m.id} className="rounded-2xl border bg-card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-semibold text-sm truncate">{m.name}</h4>
                      <p className="text-xs text-muted-foreground capitalize">{m.speciesLabel} · {m.ageWeeks} wks</p>
                    </div>
                    <Badge variant={m.isActive ? "secondary" : "outline"} className="text-[10px]">
                      {m.isActive ? "Active" : "Closed"}
                    </Badge>
                  </div>

                  <div className="space-y-1.5 text-xs divide-y">
                    <MetricRow label="Alive / Initial" value={`${m.currentCount.toLocaleString()} / ${m.initialCount.toLocaleString()}`} />
                    <MetricRow
                      label="Mortality"
                      value={`${m.totalMortality.toLocaleString()} (${m.mortalityPct.toFixed(1)}%)`}
                      tone={m.mortalityPct > 5 ? "warn" : undefined}
                    />
                    {m.avgLayRate !== null && (
                      <MetricRow label="Avg Lay Rate" value={`${m.avgLayRate.toFixed(1)}% (${m.totalCrates} cr)`} tone="ok" />
                    )}
                    <MetricRow label="Total Invested" value={`₦${Math.round(m.totalInvested).toLocaleString()}`} />
                    <MetricRow label="Cost / Live Animal" value={`₦${m.costPerBird.toLocaleString()}`} />
                    <MetricRow label="Total Sales" value={`₦${Math.round(m.totalSales).toLocaleString()}`} />
                    <MetricRow
                      label="Net Position"
                      value={`${m.netProfit >= 0 ? "+" : "-"}₦${Math.round(Math.abs(m.netProfit)).toLocaleString()}`}
                      tone={m.netProfit >= 0 ? "ok" : "warn"}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end pt-2 border-t">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>Close</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function MetricRow({ label, value, tone }: { label: string; value: string; tone?: "ok" | "warn" }) {
  return (
    <div className="flex items-center justify-between pt-1.5 first:pt-0">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-semibold ${tone === "ok" ? "text-primary" : tone === "warn" ? "text-destructive" : ""}`}>
        {value}
      </span>
    </div>
  );
}
