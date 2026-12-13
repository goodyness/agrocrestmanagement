import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calculator, Loader2, Sprout } from "lucide-react";
import EggProductionCalculatorCard, { type EggProductionRow } from "../admin/livestock/EggProductionCalculatorCard";

interface ManagerBatch {
  id: string;
  species: string;
  species_type?: string | null;
  stage?: string | null;
  date_acquired?: string | null;
  current_quantity: number;
  is_active: boolean;
}

interface ManagerEggCalculatorPageProps {
  cutoff: string;
}

export default function ManagerEggCalculatorPage({ cutoff }: ManagerEggCalculatorPageProps) {
  const [batches, setBatches] = useState<ManagerBatch[]>([]);
  const [batchesLoading, setBatchesLoading] = useState(true);
  const [batchesError, setBatchesError] = useState<string | null>(null);
  const [selectedBatchId, setSelectedBatchId] = useState("");
  const [rows, setRows] = useState<EggProductionRow[]>([]);
  const [rowsLoading, setRowsLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setBatchesLoading(true);
    setBatchesError(null);
    Promise.all([
      supabase
        .from("livestock_batches")
        .select("id, species, species_type, stage, date_acquired, current_quantity, is_active")
        .order("date_acquired", { ascending: false }),
      supabase.from("farm_manager_hidden_batches").select("batch_id"),
    ]).then(([{ data, error }, hiddenRes]) => {
      if (cancelled) return;
      if (error) {
        setBatchesError(error.message);
        setBatches([]);
        setBatchesLoading(false);
        return;
      }
      const hiddenIds = new Set(
        ((hiddenRes.data as Array<{ batch_id: string }> | null) || []).map((r) => r.batch_id)
      );
      const list = (((data as unknown) as ManagerBatch[]) || []).filter(
        (b) => !hiddenIds.has(b.id)
      );
      setBatches(list);
      if (list.length === 1) {
        setSelectedBatchId(list[0].id);
      }
      setBatchesLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedBatchId || !cutoff) {
      setRows([]);
      return;
    }

    let cancelled = false;
    setRowsLoading(true);
    supabase
      .from("batch_egg_production")
      .select("date, crates, pieces, cracked_pieces")
      .eq("batch_id", selectedBatchId)
      .gte("created_at", cutoff)
      .order("date", { ascending: true })
      .then(({ data }) => {
        if (!cancelled) {
          setRows(((data as unknown) as EggProductionRow[]) || []);
          setRowsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedBatchId, cutoff]);

  const selectedBatch = batches.find((b) => b.id === selectedBatchId) || null;

  const formatLabel = (b: ManagerBatch) => {
    const base = b.species_type || b.species;
    const stage = b.stage ? ` (${b.stage})` : "";
    return `${base}${stage} · ${b.current_quantity} birds${b.is_active ? "" : " (Inactive)"}`;
  };

  if (batchesLoading) {
    return (
      <Card>
        <CardContent className="py-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading visible batches...
        </CardContent>
      </Card>
    );
  }

  if (batchesError) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-destructive">
          <p className="font-medium">Unable to load batches</p>
          <p className="text-sm text-muted-foreground mt-1">{batchesError}</p>
        </CardContent>
      </Card>
    );
  }

  if (batches.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <Sprout className="h-10 w-10 mx-auto mb-2 opacity-50" />
          <p className="font-medium">No visible batches available</p>
          <p className="text-sm">Batches enabled for your manager account will appear here.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {batches.length > 1 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Calculator className="h-4 w-4 text-primary" />
              Select Batch
            </CardTitle>
            <CardDescription className="text-xs">
              Choose one of your visible batches before calculating egg production.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="max-w-sm space-y-1.5">
              <Label htmlFor="manager-egg-batch">Allowed Batch</Label>
              <Select value={selectedBatchId} onValueChange={setSelectedBatchId}>
                <SelectTrigger id="manager-egg-batch">
                  <SelectValue placeholder="Select a batch first..." />
                </SelectTrigger>
                <SelectContent>
                  {batches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {formatLabel(b)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      )}

      {!selectedBatch ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Select a batch above to calculate its egg production.
          </CardContent>
        </Card>
      ) : rowsLoading ? (
        <Card>
          <CardContent className="py-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading egg production records...
          </CardContent>
        </Card>
      ) : (
        <EggProductionCalculatorCard
          rows={rows}
          title={`Egg Production Calculator — ${selectedBatch.species_type || selectedBatch.species}`}
        />
      )}
    </div>
  );
}
