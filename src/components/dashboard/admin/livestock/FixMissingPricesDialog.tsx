import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Coins } from "lucide-react";
import { toast } from "sonner";
import { computeEggValueForPrice } from "@/lib/managerMonthlyReport";

interface EggRow {
  id: string;
  date: string;
  crates: number;
  pieces: number;
  price_per_crate: number | null;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  missingRows: EggRow[];
  currentPrice: number;
  focusRowId?: string | null;
  onSaved: () => void;
}

export default function FixMissingPricesDialog({ open, onOpenChange, missingRows, currentPrice, focusRowId, onSaved }: Props) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [bulkPrice, setBulkPrice] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const init: Record<string, string> = {};
    for (const r of missingRows) {
      init[r.id] = currentPrice > 0 ? String(currentPrice) : "";
    }
    setValues(init);
    setBulkPrice(currentPrice > 0 ? String(currentPrice) : "");
  }, [open, missingRows, currentPrice]);

  const applyToAll = () => {
    const p = Number(bulkPrice);
    if (!Number.isFinite(p) || p <= 0) {
      toast.error("Enter a valid crate price greater than 0");
      return;
    }
    const next: Record<string, string> = {};
    for (const r of missingRows) next[r.id] = String(p);
    setValues(next);
  };

  const handleSave = async () => {
    const updates: { id: string; price: number; eggValue: number }[] = [];
    for (const r of missingRows) {
      const raw = (values[r.id] ?? "").trim();
      if (!raw) continue;
      const price = Number(raw);
      if (!Number.isFinite(price) || price <= 0) {
        toast.error(`Enter a valid positive price for ${new Date(r.date).toLocaleDateString("en-GB")}`);
        return;
      }
      updates.push({ id: r.id, price, eggValue: computeEggValueForPrice(r.crates, r.pieces, price) });
    }
    if (!updates.length) {
      toast.error("Enter a price for at least one record");
      return;
    }

    setSaving(true);
    try {
      for (const u of updates) {
        const { error } = await supabase
          .from("batch_egg_production")
          .update({ price_per_crate: u.price, egg_value: u.eggValue })
          .eq("id", u.id);
        if (error) throw error;
      }
      toast.success(`Updated price for ${updates.length} record${updates.length > 1 ? "s" : ""}`);
      onOpenChange(false);
      onSaved();
    } catch (e: any) {
      toast.error(e?.message || "Failed to update prices");
    } finally {
      setSaving(false);
    }
  };

  const ordered = [...missingRows].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[88dvh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Coins className="h-4 w-4 text-primary" /> Fix missing crate prices
          </DialogTitle>
          <DialogDescription>
            Enter the price per crate for each unpriced production day. Leave a row blank to skip it.
          </DialogDescription>
        </DialogHeader>

        {ordered.length > 1 && (
          <div className="flex flex-wrap items-end gap-2 rounded-lg border bg-muted/30 p-3">
            <div className="flex-1 min-w-[140px] space-y-1">
              <Label htmlFor="bulk-missing-price" className="text-xs">Apply one price to all ({ordered.length} days)</Label>
              <Input id="bulk-missing-price" type="number" min="1" step="any" value={bulkPrice} onChange={(e) => setBulkPrice(e.target.value)} placeholder="e.g. 5000" />
            </div>
            <Button type="button" size="sm" variant="outline" onClick={applyToAll}>Fill all</Button>
          </div>
        )}

        <div className="overflow-y-auto space-y-2 pr-1 flex-1">
          {ordered.map((r) => {
            const totalEggs = Number(r.crates || 0) * 30 + Number(r.pieces || 0);
            const raw = values[r.id] ?? "";
            const num = Number(raw);
            const preview = Number.isFinite(num) && num > 0 ? computeEggValueForPrice(r.crates, r.pieces, num) : null;
            const highlighted = focusRowId === r.id;
            return (
              <div key={r.id} className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border p-3 ${highlighted ? "border-primary bg-primary/5" : ""}`}>
                <div className="min-w-0">
                  <p className="font-medium text-sm">{new Date(`${r.date}T12:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</p>
                  <p className="text-xs text-muted-foreground">
                    {r.crates} crate{r.crates === 1 ? "" : "s"}, {r.pieces} pc ({totalEggs.toLocaleString()} eggs)
                  </p>
                </div>
                <div className="flex items-center gap-2 sm:w-52">
                  <Input
                    type="number"
                    min="1"
                    step="any"
                    aria-label={`Crate price for ${r.date}`}
                    placeholder="₦ / crate"
                    value={raw}
                    onChange={(e) => setValues((prev) => ({ ...prev, [r.id]: e.target.value }))}
                  />
                  <span className="text-xs text-muted-foreground whitespace-nowrap min-w-[72px] text-right">
                    {preview != null ? `₦${Math.round(preview).toLocaleString()}` : "—"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <DialogFooter className="pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
            Save prices
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}