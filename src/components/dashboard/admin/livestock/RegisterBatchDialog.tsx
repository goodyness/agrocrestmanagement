import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { isValidBatchName, normalizeBatchName } from "@/lib/batchName";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  branchId: string | null;
  batch?: any;
}

const SPECIES_CONFIG: Record<string, { types: string[]; stages: Record<string, string[]> }> = {
  // ... existing config (unchanged)
  chicken: {
    types: ["layer", "broiler", "noiler", "cockerel", "other"],
    stages: {
      layer: ["pullet", "point_of_cage", "point_of_lay", "laying"],
      broiler: ["pullet", "grower", "finisher"],
      noiler: ["pullet", "grower", "adult"],
      cockerel: ["chick", "grower", "adult"],
      other: ["chick", "grower", "adult"],
    },
  },
  pig: {
    types: [],
    stages: { "": ["piglet", "weaner", "grower", "finisher", "sow", "boar"] },
  },
  goat: {
    types: ["west_african_dwarf", "red_sokoto", "sahel", "boer", "other"],
    stages: { "": ["kid", "yearling", "adult", "doe", "buck"] },
  },
  cattle: {
    types: ["white_fulani", "ndama", "muturu", "sokoto_gudali", "other"],
    stages: { "": ["calf", "yearling", "adult", "cow", "bull"] },
  },
  other: {
    types: [],
    stages: { "": ["young", "adult"] },
  },
};

const STAGE_LABELS: Record<string, string> = {
  pullet: "Day-Old / Pullet",
  point_of_cage: "Point of Cage (~16 weeks)",
  point_of_lay: "Point of Lay (~20 weeks)",
  laying: "Currently Laying",
  piglet: "Piglet (0-4 weeks)",
  weaner: "Weaner (4-8 weeks)",
  grower: "Grower",
  finisher: "Finisher",
  sow: "Sow (Female breeder)",
  boar: "Boar (Male breeder)",
  kid: "Kid",
  yearling: "Yearling",
  adult: "Adult",
  doe: "Doe (Female)",
  buck: "Buck (Male)",
  calf: "Calf",
  cow: "Cow",
  bull: "Bull",
  chick: "Chick",
  young: "Young",
};

const RegisterBatchDialog = ({ open, onOpenChange, onSuccess, branchId, batch }: Props) => {
  const [loading, setLoading] = useState(false);
  const [batchName, setBatchName] = useState(batch?.batch_name || "");
  const [species, setSpecies] = useState(batch?.species || "");
  const [speciesType, setSpeciesType] = useState(batch?.species_type || "");
  const [stage, setStage] = useState(batch?.stage || "");
  const [ageWeeks, setAgeWeeks] = useState(batch?.age_weeks || 0);
  const [quantity, setQuantity] = useState(batch?.quantity || 0);
  const [currentQuantity, setCurrentQuantity] = useState(batch?.current_quantity || 0);
  const [source, setSource] = useState(batch?.source || "");
  const [costPerUnit, setCostPerUnit] = useState(batch?.cost_per_unit || 0);
  const [notes, setNotes] = useState(batch?.notes || "");
  const [budget, setBudget] = useState<string>(batch?.budget?.toString() || "0");
  const [adminContribution, setAdminContribution] = useState<string>(batch?.admin_contribution?.toString() || "0");
  const [availabilityStatus, setAvailabilityStatus] = useState<"available" | "pending">(
    (batch?.availability_status as any) || "available"
  );
  const [expectedSource, setExpectedSource] = useState(batch?.expected_source || "");
  const [expectedCost, setExpectedCost] = useState<string>(batch?.expected_cost_per_unit?.toString() || "");
  const [expectedArrival, setExpectedArrival] = useState<string>(batch?.expected_arrival_date || "");
  const [hasPartner, setHasPartner] = useState(false);
  const [partnerId, setPartnerId] = useState("");
  const [partnerShare, setPartnerShare] = useState("50");
  const [partnerProfitShare, setPartnerProfitShare] = useState("50");
  const [partnerInvestment, setPartnerInvestment] = useState("0");
  const [partners, setPartners] = useState<any[]>([]);
  const [existingPartnerLink, setExistingPartnerLink] = useState<any | null>(null);

  useEffect(() => {
    if (!open) return;
    supabase
      .from("partners")
      .select("id, profiles!partners_profile_id_fkey(name, email)")
      .then(({ data }) => setPartners(data || []));

    if (batch?.id) {
      supabase
        .from("partner_batches")
        .select("*, partners(id, profiles!partners_profile_id_fkey(name, email))")
        .eq("batch_id", batch.id)
        .maybeSingle()
        .then(({ data }) => {
          if (data) {
            setExistingPartnerLink(data);
            setHasPartner(true);
            setPartnerId(data.partner_id);
            setPartnerShare(String(data.share_percentage ?? "50"));
            setPartnerProfitShare(String(data.profit_share_percentage ?? data.share_percentage ?? "50"));
            setPartnerInvestment(String(data.investment_amount ?? "0"));
          }
        });
    }
  }, [open, batch?.id]);


  const config = SPECIES_CONFIG[species];
  const types = config?.types || [];
  const stageKey = types.length > 0 ? speciesType : "";
  const stages = config?.stages[stageKey] || config?.stages[""] || [];

  const needsAge = ["point_of_cage", "point_of_lay", "grower", "finisher", "weaner", "yearling"].includes(stage);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidBatchName(batchName)) {
      toast.error("Enter a batch name of up to 120 characters");
      return;
    }
    const cleanBatchName = normalizeBatchName(batchName);
    setLoading(true);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast.error("Not authenticated");
      setLoading(false);
      return;
    }

    const defaultAge = stage === "pullet" || stage === "chick" || stage === "piglet" || stage === "kid" || stage === "calf" ? 0
      : stage === "point_of_cage" ? 16
        : stage === "point_of_lay" ? 20
          : stage === "weaner" ? 4
            : ageWeeks;

    const isPending = availabilityStatus === "pending";

    const batchData: any = {
      branch_id: branchId,
      batch_name: cleanBatchName,
      species,
      species_type: speciesType || null,
      stage,
      age_weeks: isPending ? 0 : (needsAge ? ageWeeks : defaultAge),
      quantity,
      current_quantity: batch ? (currentQuantity || quantity) : quantity,
      date_acquired: isPending
        ? (batch?.date_acquired || new Date().toISOString().split("T")[0])
        : (batch?.date_acquired || new Date().toISOString().split("T")[0]),
      source: source || null,
      cost_per_unit: costPerUnit,
      total_cost: costPerUnit * quantity,
      notes: notes || null,
      budget: parseFloat(budget) || 0,
      admin_contribution: parseFloat(adminContribution) || 0,
      has_started_laying: !isPending && stage === "laying",
      laying_start_date: !isPending && stage === "laying" ? (batch?.laying_start_date || new Date().toISOString().split("T")[0]) : null,
      registered_by: batch?.registered_by || user.id,
      availability_status: availabilityStatus,
      expected_source: isPending ? (expectedSource || null) : (expectedSource || null),
      expected_cost_per_unit: expectedCost ? parseFloat(expectedCost) : null,
      expected_arrival_date: expectedArrival || null,
    };


    let error;
    let insertedId: string | null = null;
    if (batch?.id) {
      const { error: updateError } = await supabase
        .from("livestock_batches")
        .update(batchData)
        .eq("id", batch.id);
      error = updateError;
    } else {
      const { data: ins, error: insertError } = await supabase
        .from("livestock_batches")
        .insert(batchData)
        .select("id")
        .single();
      error = insertError;
      insertedId = ins?.id || null;
    }

    if (error) {
      toast.error(`Failed to ${batch ? 'update' : 'register'} batch: ` + error.message);
      setLoading(false);
      return;
    }

    // Partner link handling — create on new batch OR upsert on edit
    const targetBatchId = batch?.id || insertedId;
    if (hasPartner && partnerId && targetBatchId) {
      const linkPayload = {
        partner_id: partnerId,
        batch_id: targetBatchId,
        share_percentage: parseFloat(partnerShare) || 0,
        profit_share_percentage: parseFloat(partnerProfitShare) || 0,
        investment_amount: parseFloat(partnerInvestment) || 0,
      };
      if (existingPartnerLink) {
        const { error: upErr } = await supabase
          .from("partner_batches")
          .update(linkPayload)
          .eq("id", existingPartnerLink.id);
        if (upErr) toast.error("Partner link update failed: " + upErr.message);
        else toast.success("Batch & partner details updated");
      } else {
        const { error: linkErr } = await supabase.from("partner_batches").insert(linkPayload);
        if (linkErr) toast.error("Batch saved, but partner link failed: " + linkErr.message);
        else {
          // Auto-create pending acceptance so partner sees it
          await supabase.from("batch_acceptances").insert([{
            batch_id: targetBatchId,
            partner_id: partnerId,
            admin_contribution_snapshot: parseFloat(adminContribution) || 0,
            accepted_budget: parseFloat(budget) || 0,
          }] as any);
          toast.success("Batch linked; awaiting partner acceptance");
        }
      }
    } else if (!hasPartner && existingPartnerLink) {
      // Toggled off — remove existing link
      await supabase.from("partner_batches").delete().eq("id", existingPartnerLink.id);
      toast.success("Partner unlinked");
    } else {
      toast.success(`Livestock batch ${batch ? 'updated' : 'registered'} successfully!`);
    }

    onOpenChange(false);
    if (!batch) resetForm();
    onSuccess();
    setLoading(false);
  };

  const resetForm = () => {
    setBatchName("");
    setSpecies("");
    setSpeciesType("");
    setStage("");
    setAgeWeeks(0);
    setQuantity(0);
    setCurrentQuantity(0);
    setSource("");
    setCostPerUnit(0);
    setNotes("");
    setBudget("0");
    setHasPartner(false);
    setPartnerId("");
    setPartnerShare("50");
    setPartnerProfitShare("50");
    setPartnerInvestment("0");
    setExistingPartnerLink(null);
  };


  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-0 gap-0 rounded-[24px] overflow-hidden">
        <DialogHeader className="px-5 py-4 border-b bg-muted/30">
          <DialogTitle className="text-lg font-semibold">
            {batch ? "Edit Livestock Batch" : "Register New Batch"}
          </DialogTitle>
          <p className="text-xs text-muted-foreground">
            {batch ? "Update flock or livestock intake details." : "Set up a new livestock group, stock count, and budget."}
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col">
          <div className="px-5 py-4 space-y-4 max-h-[68vh] overflow-y-auto">
            {/* 1. Identity & Species */}
            <div className="rounded-2xl border bg-card p-4 space-y-3.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">1. Identity &amp; Species</p>
              <div className="space-y-1.5">
                <Label htmlFor="batch-name" className="text-xs font-medium">Batch Name *</Label>
                <Input
                  id="batch-name"
                  value={batchName}
                  onChange={(e) => setBatchName(e.target.value)}
                  placeholder="e.g. January Layer Flock"
                  maxLength={120}
                  required
                  className="rounded-xl h-10"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Species *</Label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {[
                    { value: "chicken", label: "Chicken", emoji: "🐔" },
                    { value: "pig", label: "Pig", emoji: "🐷" },
                    { value: "goat", label: "Goat", emoji: "🐐" },
                    { value: "cattle", label: "Cattle", emoji: "🐄" },
                    { value: "other", label: "Other", emoji: "🐾" },
                  ].map((item) => {
                    const active = species === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => {
                          setSpecies(item.value);
                          setSpeciesType("");
                          setStage("");
                        }}
                        className={`h-16 rounded-2xl border flex flex-col items-center justify-center gap-1 text-xs font-medium transition ${
                          active
                            ? "border-primary bg-primary/10 text-primary shadow-xs"
                            : "border-border bg-muted/40 text-foreground hover:bg-muted/70"
                        }`}
                      >
                        <span className="text-lg leading-none">{item.emoji}</span>
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {(types.length > 0 || (stages.length > 0 && (species === "chicken" ? speciesType : true))) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {types.length > 0 && (
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Type *</Label>
                      <Select value={speciesType} onValueChange={(v) => { setSpeciesType(v); setStage(""); }}>
                        <SelectTrigger className="rounded-xl h-10"><SelectValue placeholder="Select type" /></SelectTrigger>
                        <SelectContent>
                          {types.map((t) => (
                            <SelectItem key={t} value={t} className="capitalize">
                              {t.replace(/_/g, " ")}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {stages.length > 0 && (species === "chicken" ? speciesType : true) && (
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Stage *</Label>
                      <Select value={stage} onValueChange={setStage}>
                        <SelectTrigger className="rounded-xl h-10"><SelectValue placeholder="Select stage" /></SelectTrigger>
                        <SelectContent>
                          {stages.map((s) => (
                            <SelectItem key={s} value={s}>
                              {STAGE_LABELS[s] || s.replace(/_/g, " ")}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 2. Stock & Availability */}
            <div className="rounded-2xl border bg-muted/30 p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <Label className="text-sm font-semibold">📦 Stock already on-hand?</Label>
                  <p className="text-[11px] text-muted-foreground">
                    Turn off if awaiting arrival — age won&apos;t count until confirmed.
                  </p>
                </div>
                <Switch
                  checked={availabilityStatus === "available"}
                  onCheckedChange={(v) => setAvailabilityStatus(v ? "available" : "pending")}
                />
              </div>

              {availabilityStatus === "pending" && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  <div className="space-y-1">
                    <Label className="text-[11px]">Expected Source</Label>
                    <Input className="rounded-xl h-9" value={expectedSource} onChange={(e) => setExpectedSource(e.target.value)} placeholder="Supplier / farm" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px]">Est. Cost / Unit (₦)</Label>
                    <Input className="rounded-xl h-9" type="number" min={0} value={expectedCost} onChange={(e) => setExpectedCost(e.target.value)} placeholder="0" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px]">Expected Arrival</Label>
                    <Input className="rounded-xl h-9" type="date" value={expectedArrival} onChange={(e) => setExpectedArrival(e.target.value)} />
                  </div>
                  <p className="col-span-full text-[11px] text-muted-foreground">
                    Marked <Badge variant="secondary" className="mx-1 text-[10px]">Pending</Badge> until you or the partner confirm arrival.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">
                    {availabilityStatus === "pending" ? "Expected Qty *" : "Initial Qty *"}
                  </Label>
                  <Input
                    className="rounded-xl h-10"
                    type="number"
                    min={1}
                    value={quantity || ""}
                    onChange={(e) => setQuantity(parseInt(e.target.value) || 0)}
                    placeholder="e.g. 500"
                    required
                  />
                </div>

                {batch && availabilityStatus === "available" && (
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Current Qty *</Label>
                    <Input
                      className="rounded-xl h-10"
                      type="number"
                      min={0}
                      value={currentQuantity}
                      onChange={(e) => setCurrentQuantity(parseInt(e.target.value) || 0)}
                      placeholder="Current"
                      required
                    />
                  </div>
                )}

                {needsAge && (
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Age (weeks) *</Label>
                    <Input
                      className="rounded-xl h-10"
                      type="number"
                      min={0}
                      value={ageWeeks}
                      onChange={(e) => setAgeWeeks(parseInt(e.target.value) || 0)}
                      placeholder="Weeks"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* 3. Source, Cost & Budget */}
            <div className="rounded-2xl border bg-card p-4 space-y-3.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">3. Cost &amp; Budget</p>
              {availabilityStatus === "available" ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Source *</Label>
                      {species !== "chicken" && species ? (
                        <Select value={source} onValueChange={setSource}>
                          <SelectTrigger className="rounded-xl h-10"><SelectValue placeholder="Select source" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="bought">🏪 Bought from Outside</SelectItem>
                            <SelectItem value="born_on_farm">🐣 Gave Birth To (On Farm)</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input className="rounded-xl h-10" value={source} onChange={(e) => setSource(e.target.value)} placeholder="Hatchery or supplier" />
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Cost per Unit (₦)</Label>
                      <Input
                        className="rounded-xl h-10"
                        type="number"
                        min={0}
                        value={costPerUnit || ""}
                        onChange={(e) => setCostPerUnit(parseFloat(e.target.value) || 0)}
                        placeholder="0"
                      />
                      {quantity > 0 && costPerUnit > 0 && (
                        <p className="text-[11px] font-medium text-primary">
                          Total intake: ₦{(quantity * costPerUnit).toLocaleString()}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Batch Budget (₦)</Label>
                      <Input className="rounded-xl h-10" type="number" min={0} value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="Total budget" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Admin Contribution (₦)</Label>
                      <Input className="rounded-xl h-10" type="number" min={0} value={adminContribution} onChange={(e) => setAdminContribution(e.target.value)} placeholder="0" />
                    </div>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Expenses on this batch reduce the budget. Partner adds their contribution on acceptance.
                  </p>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Projected Budget (₦)</Label>
                      <Input className="rounded-xl h-10" type="number" min={0} value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="Estimated budget" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Admin Contribution (₦)</Label>
                      <Input className="rounded-xl h-10" type="number" min={0} value={adminContribution} onChange={(e) => setAdminContribution(e.target.value)} placeholder="0" />
                    </div>
                  </div>
                  <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-2.5 text-[11px] text-amber-800 dark:text-amber-300">
                    Source, actual cost/unit and current quantity stay hidden until stock arrives.
                  </div>
                </>
              )}
            </div>

            {/* 4. Partner & Notes */}
            <div className="rounded-2xl border bg-primary/5 p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <Label className="text-sm font-semibold">🤝 Investment partner?</Label>
                  <p className="text-[11px] text-muted-foreground">
                    {existingPartnerLink ? "Edit or remove this batch's partner link" : "Link this batch to a partner"}
                  </p>
                </div>
                <Switch checked={hasPartner} onCheckedChange={setHasPartner} />
              </div>
              {hasPartner && (
                <div className="space-y-2.5 pt-1">
                  <Select value={partnerId} onValueChange={setPartnerId}>
                    <SelectTrigger className="rounded-xl h-10 bg-background"><SelectValue placeholder="Select partner" /></SelectTrigger>
                    <SelectContent>
                      {partners.length === 0 ? (
                        <div className="px-2 py-3 text-xs text-muted-foreground">No partners yet. Create one in the Partners tab.</div>
                      ) : partners.map((p: any) => (
                        <SelectItem key={p.id} value={p.id}>{p.profiles?.name} • {p.profiles?.email}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <Label className="text-[11px]">Ownership %</Label>
                      <Input className="rounded-xl h-9 bg-background" type="number" value={partnerShare} onChange={e => setPartnerShare(e.target.value)} />
                    </div>
                    <div>
                      <Label className="text-[11px]">Profit Share %</Label>
                      <Input className="rounded-xl h-9 bg-background" type="number" value={partnerProfitShare} onChange={e => setPartnerProfitShare(e.target.value)} />
                    </div>
                    <div>
                      <Label className="text-[11px]">Investment (₦)</Label>
                      <Input className="rounded-xl h-9 bg-background" type="number" value={partnerInvestment} onChange={e => setPartnerInvestment(e.target.value)} />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Notes (optional)</Label>
              <Textarea
                className="rounded-xl min-h-[72px]"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Additional notes about this batch..."
              />
            </div>
          </div>

          <div className="px-5 py-3.5 border-t bg-background flex items-center justify-end gap-2">
            <Button type="button" variant="outline" className="rounded-xl" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              className="rounded-xl px-6"
              disabled={loading || !isValidBatchName(batchName) || !species || !stage || quantity <= 0}
            >
              {loading ? (batch ? "Updating..." : "Registering...") : (batch ? "Update Batch" : "Register Batch")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default RegisterBatchDialog;
