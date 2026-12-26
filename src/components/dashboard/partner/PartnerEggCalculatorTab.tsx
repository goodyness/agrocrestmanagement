import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Egg, Handshake, Loader2 } from "lucide-react";
import EggProductionCalculatorCard, { type EggProductionRow } from "../admin/livestock/EggProductionCalculatorCard";

interface PartnerBatch {
  id: string;
  name?: string | null;
  species: string;
  species_type?: string | null;
  stage?: string | null;
  current_quantity: number;
  is_active: boolean;
}

interface PartnerEggCalculatorTabProps {
  batches: PartnerBatch[];
}

export default function PartnerEggCalculatorTab({ batches }: PartnerEggCalculatorTabProps) {
  const [selectedBatchId, setSelectedBatchId] = useState<string>(() =>
    batches.length === 1 ? batches[0].id : "",
  );
  const [rows, setRows] = useState<EggProductionRow[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (batches.length === 1) {
      setSelectedBatchId(batches[0].id);
    } else if (selectedBatchId && !batches.some((b) => b.id === selectedBatchId)) {
      setSelectedBatchId("");
    }
  }, [batches, selectedBatchId]);

  useEffect(() => {
    if (!selectedBatchId) {
      setRows([]);
      return;
    }

    let cancelled = false;
    setLoading(true);
    supabase
      .from("batch_egg_production" as any)
      .select("date, crates, pieces, cracked_pieces")
      .eq("batch_id", selectedBatchId)
      .order("date", { ascending: true })
      .then(({ data }) => {
        if (!cancelled) {
          setRows(((data as unknown) as EggProductionRow[]) || []);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedBatchId]);

  const selectedBatch = batches.find((b) => b.id === selectedBatchId) || null;

  const formatLabel = (b: PartnerBatch) => {
    const base = b.name?.trim() || b.species_type || b.species;
    return `${base} · ${b.current_quantity} birds${b.is_active ? "" : " (Inactive)"}`;
  };

  if (batches.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <Handshake className="h-10 w-10 mx-auto mb-2 opacity-50" />
          <p className="font-medium">No batches assigned yet</p>
          <p className="text-sm">Once an admin links you to your batches, you can calculate egg production here.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Egg className="h-6 w-6 text-primary" />
          Egg Production Calculator
        </h1>
        <p className="text-sm text-muted-foreground">
          Calculate eggs produced (30 pcs = 1 crate) and cracked counts for your assigned batches.
        </p>
      </div>

      {batches.length > 1 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Select Batch</CardTitle>
            <CardDescription className="text-xs">
              Choose one of your assigned batches before calculating egg production.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="max-w-sm space-y-1.5">
              <Label htmlFor="partner-egg-batch">Assigned Batch</Label>
              <Select value={selectedBatchId} onValueChange={setSelectedBatchId}>
                <SelectTrigger id="partner-egg-batch">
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
      ) : loading ? (
        <Card>
          <CardContent className="py-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading egg production records...
          </CardContent>
        </Card>
      ) : (
        <EggProductionCalculatorCard
          rows={rows}
          title={`Egg Production Calculator — ${selectedBatch.name?.trim() || selectedBatch.species_type || selectedBatch.species}`}
        />
      )}
    </div>
  );
}
