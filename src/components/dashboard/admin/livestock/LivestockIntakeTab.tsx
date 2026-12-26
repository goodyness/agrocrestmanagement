import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Plus,
  Edit2,
  Trash2,
  Search,
  ChevronUp,
  ChevronDown,
  ChevronRight,
  Layers,
  Egg,
  Wheat,
  DollarSign,
  Calendar,
  Scale,
} from "lucide-react";
import { toast } from "sonner";
import { useBranch } from "@/contexts/BranchContext";
import RegisterBatchDialog from "./RegisterBatchDialog";
import BatchDetailView from "./BatchDetailView";
import BatchComparisonModal from "./BatchComparisonModal";
import PaginationControls from "@/components/PaginationControls";
import { usePagination } from "@/hooks/usePagination";
import { getBatchDisplayName } from "@/lib/batchName";

type BatchStatusFilter = "all" | "active" | "closed";

const SPECIES_ICONS: Record<string, string> = {
  chicken: "🐔",
  pig: "🐷",
  goat: "🐐",
  cattle: "🐄",
  other: "🐾",
};

function formatBatchCode(batch: any, index: number): string {
  const yearSource = batch.date_acquired || batch.created_at || "";
  const yearMatch = String(yearSource).match(/^(\d{4})/);
  const year = yearMatch ? yearMatch[1] : String(new Date().getFullYear());
  const numericTail = String(batch.id || "").replace(/\D/g, "").slice(-3);
  const suffix = numericTail.length === 3 ? numericTail : String(101 + index);
  return `BAT-${year}-${suffix}`;
}

function formatSpeciesCategory(batch: any): string {
  const sp = String(batch.species || "").trim().toLowerCase();
  const st = String(batch.species_type || "").trim().toLowerCase();
  if (sp === "chicken") {
    const label = st ? st.charAt(0).toUpperCase() + st.slice(1) : "Flock";
    return `Poultry • ${label}`;
  }
  const spLabel = sp ? sp.charAt(0).toUpperCase() + sp.slice(1) : "Livestock";
  const stLabel = st ? ` • ${st.charAt(0).toUpperCase() + st.slice(1)}` : "";
  return `Livestock • ${spLabel}${stLabel}`;
}

function formatArrivalDate(raw?: string): string {
  if (!raw) return "—";
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

const LivestockIntakeTab = () => {
  const { currentBranchId } = useBranch();
  const [batches, setBatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBatch, setSelectedBatch] = useState<any | null>(null);
  const [initialDetailTab, setInitialDetailTab] = useState<string | undefined>(undefined);
  const [editingBatch, setEditingBatch] = useState<any | null>(null);
  const [showRegister, setShowRegister] = useState(false);
  const [showCompare, setShowCompare] = useState(false);
  const [speciesFilter, setSpeciesFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<BatchStatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const fetchBatches = async () => {
    setLoading(true);
    let query = supabase
      .from("livestock_batches")
      .select("*")
      .order("created_at", { ascending: false });

    if (currentBranchId) query = query.eq("branch_id", currentBranchId);
    if (speciesFilter !== "all") query = query.eq("species", speciesFilter);

    const { data, error } = await query;
    if (error) {
      toast.error("Failed to load livestock batches");
    } else {
      setBatches(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchBatches();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentBranchId, speciesFilter]);

  useEffect(() => {
    if (batches.length > 0 && Object.keys(expandedIds).length === 0) {
      const isDesktop = typeof window !== "undefined" && window.innerWidth >= 1024;
      const initial: Record<string, boolean> = { [batches[0].id]: true };
      if (isDesktop && batches.length > 1) {
        initial[batches[1].id] = true;
      }
      setExpandedIds(initial);
    }
  }, [batches, expandedIds]);

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this batch? This action cannot be undone.")) return;

    const { error } = await supabase.from("livestock_batches").delete().eq("id", id);
    if (error) {
      toast.error("Failed to delete batch: " + error.message);
    } else {
      toast.success("Batch deleted successfully");
      fetchBatches();
    }
  };

  const handleEdit = (e: React.MouseEvent, batch: any) => {
    e.stopPropagation();
    setEditingBatch(batch);
  };

  const openBatch = (batch: any, tab?: string) => {
    setInitialDetailTab(tab);
    setSelectedBatch(batch);
  };

  const counts = useMemo(() => {
    const active = batches.filter((b) => Boolean(b.is_active)).length;
    const closed = batches.filter((b) => !b.is_active).length;
    return { all: batches.length, active, closed };
  }, [batches]);

  const filteredBatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return batches.filter((b, idx) => {
      const isActive = Boolean(b.is_active);
      if (statusFilter === "active" && !isActive) return false;
      if (statusFilter === "closed" && isActive) return false;
      if (!q) return true;
      const hay = [
        formatBatchCode(b, idx),
        getBatchDisplayName(b),
        b.species,
        b.species_type,
        b.stage,
        b.source,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [batches, searchQuery, statusFilter]);

  const { currentPage, totalPages, paginatedRange, goToPage, getPageNumbers } = usePagination({
    totalItems: filteredBatches.length,
    itemsPerPage: 10,
  });

  const paginatedItems = filteredBatches.slice(paginatedRange.startIndex, paginatedRange.endIndex);

  const toggleExpand = (id: string) => {
    const isDesktop = typeof window !== "undefined" && window.innerWidth >= 1024;
    if (isDesktop) {
      setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
    } else {
      setExpandedIds((prev) => (prev[id] ? {} : { [id]: true }));
    }
  };

  if (selectedBatch) {
    return (
      <BatchDetailView
        batch={selectedBatch}
        initialTab={initialDetailTab}
        onBack={() => {
          setSelectedBatch(null);
          setInitialDetailTab(undefined);
          fetchBatches();
        }}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-primary">Batches</h2>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Manage your livestock groups and jump straight to daily logs.
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {batches.length >= 2 && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowCompare(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium rounded-full h-8 shrink-0"
            >
              <Scale className="w-3.5 h-3.5" />
              <span>Compare</span>
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setShowRegister(true)}
            className="inline-flex items-center gap-1.5 text-xs font-medium hover:text-primary shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Batch</span>
          </Button>
        </div>
      </div>

      {/* Search & Status Pill Tabs */}
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="w-full md:flex-1 flex items-center gap-2.5 h-11 rounded-[13px] bg-muted/70 px-3 border border-transparent focus-within:border-primary/40 transition">
          <Search className="w-4 h-4 text-muted-foreground shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search batches by ID, species, stage or source..."
            className="w-full bg-transparent text-xs font-medium text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {(
            [
              { id: "all", label: "All", count: counts.all, dotClass: "bg-primary text-primary-foreground" },
              { id: "active", label: "Active", count: counts.active, dotClass: "bg-emerald-500 text-white" },
              { id: "closed", label: "Closed", count: counts.closed, dotClass: "bg-muted-foreground/30 text-foreground" },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`h-9 rounded-full pl-3 pr-1.5 inline-flex items-center gap-1.5 text-xs font-medium transition shrink-0 ${
                  active
                    ? "bg-foreground text-background"
                    : "bg-muted text-foreground hover:bg-muted/80"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`min-w-[20px] h-5 px-1.5 rounded-full inline-flex items-center justify-center text-[11px] font-semibold ${tab.dotClass}`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}

          <select
            aria-label="Filter by species"
            value={speciesFilter}
            onChange={(e) => setSpeciesFilter(e.target.value)}
            className="h-9 rounded-full bg-muted px-3 text-xs font-medium text-foreground border border-transparent focus:border-primary/40 focus:outline-none capitalize"
          >
            <option value="all">All Species</option>
            <option value="chicken">🐔 Chicken</option>
            <option value="pig">🐷 Pig</option>
            <option value="goat">🐐 Goat</option>
            <option value="cattle">🐄 Cattle</option>
            <option value="other">🐾 Other</option>
          </select>
        </div>
      </div>

      {/* Batch Cards or Empty State */}
      {loading ? (
        <div className="text-center py-12 text-sm text-muted-foreground">Loading batches...</div>
      ) : paginatedItems.length === 0 ? (
        <div className="bg-muted/50 border border-border rounded-[27px] p-10 text-center flex flex-col items-center">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center mb-3">
            <Layers className="w-6 h-6 text-primary" />
          </div>
          <h4 className="text-base font-semibold">
            {batches.length === 0 ? "No Batches Registered Yet" : "No matching batches found"}
          </h4>
          <p className="text-xs text-muted-foreground max-w-md mt-1">
            {batches.length === 0
              ? "Register your first poultry flock or livestock batch to start tracking care schedules, feed, and production."
              : "Try adjusting your search keywords or switching the status tab above."}
          </p>
          {batches.length === 0 && (
            <Button onClick={() => setShowRegister(true)} className="mt-4 rounded-xl gap-2">
              <Plus className="w-4 h-4" />
              <span>Register Batch</span>
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            {paginatedItems.map((batch: any, index: number) => {
              const closed = !batch.is_active;
              const isExpanded = Boolean(expandedIds[batch.id]);
              const batchCode = formatBatchCode(batch, index);
              const categoryText = formatSpeciesCategory(batch);
              const liveCount = Number(batch.current_quantity ?? 0);
              const initialCount = Number(batch.quantity ?? liveCount);
              const isLayerBatch =
                batch.species === "chicken" &&
                (batch.species_type === "layer" || Boolean(batch.has_started_laying));

              return (
                <div
                  key={batch.id}
                  className="rounded-[27px] bg-muted/50 dark:bg-card border border-border p-4 space-y-3 transition-shadow hover:shadow-sm"
                >
                  {/* Row 1: Code + Category + Status */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                      <span className="px-1.5 py-0.5 rounded bg-background/80 text-[11px] font-semibold text-primary border border-border/60">
                        {batchCode}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-background/80 text-[11px] font-medium text-muted-foreground truncate border border-border/60">
                        {categoryText}
                      </span>
                      {batch.has_started_laying && (
                        <Badge className="bg-emerald-600 hover:bg-emerald-600 text-[10px] h-5 px-1.5">
                          🥚 Laying
                        </Badge>
                      )}
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full border inline-flex items-center gap-1.5 text-[11px] font-medium shrink-0 ${
                        closed
                          ? "bg-muted border-border text-muted-foreground"
                          : "bg-emerald-500/10 border-emerald-500/40 text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          closed ? "bg-muted-foreground" : "bg-emerald-500"
                        }`}
                      />
                      {closed ? "Closed" : "Active"}
                    </span>
                  </div>

                  {/* Row 2: Species Icon + Title + Collapse Toggle */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => toggleExpand(batch.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        toggleExpand(batch.id);
                      }
                    }}
                    className="flex items-center justify-between gap-3 cursor-pointer select-none"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0 ${
                          closed ? "bg-muted" : "bg-primary/10"
                        }`}
                      >
                        {SPECIES_ICONS[batch.species] || "🐾"}
                      </div>
                      <div className="min-w-0">
                        <p className="text-base font-semibold text-foreground truncate">
                          {getBatchDisplayName(batch)}
                        </p>
                        <p className="text-xs text-muted-foreground truncate capitalize mt-0.5">
                          {batch.stage ? `${String(batch.stage).replace(/_/g, " ")} • ` : ""}
                          Week {batch.age_weeks ?? 0}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        closed ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary"
                      }`}
                    >
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </span>
                  </div>

                  {/* Collapsible Details Body */}
                  {isExpanded && (
                    <div className="space-y-3 pt-1">
                      {/* Key Metrics Strip */}
                      <div className="grid grid-cols-3 gap-2 rounded-xl bg-background/70 border border-border/60 px-3 py-2.5">
                        <div>
                          <span className="block text-[10px] font-medium text-muted-foreground">Live population</span>
                          <span className="text-xs sm:text-sm font-semibold">
                            {liveCount.toLocaleString()}
                            <span className="text-[11px] font-normal text-muted-foreground">
                              /{initialCount.toLocaleString()}
                            </span>
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] font-medium text-muted-foreground">Arrival date</span>
                          <span className="text-xs sm:text-sm font-semibold">
                            {formatArrivalDate(batch.date_acquired)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] font-medium text-muted-foreground">Batch age</span>
                          <span className="text-xs sm:text-sm font-semibold">
                            Week {batch.age_weeks ?? 0}
                          </span>
                        </div>
                      </div>

                      {/* Batch Details Box */}
                      <div className="rounded-xl bg-background/70 border border-border/60 px-3 py-3 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-muted-foreground">Batch details</span>
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs gap-1"
                              onClick={(e) => handleEdit(e, batch)}
                            >
                              <Edit2 className="w-3 h-3" />
                              Edit
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-destructive"
                              onClick={(e) => handleDelete(e, batch.id)}
                              aria-label="Delete batch"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                          <div>
                            <span className="block text-[10px] font-medium text-muted-foreground">Source</span>
                            <span className="text-xs font-semibold block truncate">
                              {batch.source || "Farm Intake"}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[10px] font-medium text-muted-foreground">Initial intake</span>
                            <span className="text-xs font-semibold">
                              {initialCount.toLocaleString()}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[10px] font-medium text-muted-foreground">Stage</span>
                            <span className="text-xs font-semibold capitalize block truncate">
                              {batch.stage ? String(batch.stage).replace(/_/g, " ") : "Standard"}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[10px] font-medium text-muted-foreground">Total cost</span>
                            <span className="text-xs font-semibold">
                              ₦{Number(batch.total_cost || 0).toLocaleString()}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Quick Actions */}
                      <div className="space-y-1.5">
                        <span className="block text-xs font-medium text-muted-foreground">Quick Open</span>
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => openBatch(batch, isLayerBatch ? "eggs" : "schedule")}
                            className="h-14 rounded-2xl bg-background/70 hover:bg-background border border-border/60 flex flex-col items-center justify-center gap-1 transition"
                          >
                            {isLayerBatch ? <Egg className="w-4 h-4 text-primary" /> : <Calendar className="w-4 h-4 text-primary" />}
                            <span className="text-[11px] font-medium">{isLayerBatch ? "Eggs" : "Schedule"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openBatch(batch, isLayerBatch ? "feedprofit" : "fcr")}
                            className="h-14 rounded-2xl bg-background/70 hover:bg-background border border-border/60 flex flex-col items-center justify-center gap-1 transition"
                          >
                            <Wheat className="w-4 h-4 text-primary" />
                            <span className="text-[11px] font-medium">Feed</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openBatch(batch, "sales")}
                            className="h-14 rounded-2xl bg-background/70 hover:bg-background border border-border/60 flex flex-col items-center justify-center gap-1 transition"
                          >
                            <DollarSign className="w-4 h-4 text-primary" />
                            <span className="text-[11px] font-medium">Sales</span>
                          </button>
                        </div>
                      </div>

                      {/* Footer CTA */}
                      <button
                        type="button"
                        onClick={() => openBatch(batch)}
                        className="w-full h-11 rounded-2xl bg-background/80 hover:bg-background border border-border/70 px-4 flex items-center justify-between text-xs font-semibold text-primary transition"
                      >
                        <span>View batch full details</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <PaginationControls
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={goToPage}
            getPageNumbers={getPageNumbers}
          />
        </>
      )}

      <BatchComparisonModal
        open={showCompare}
        onOpenChange={setShowCompare}
        batches={batches}
      />

      <RegisterBatchDialog
        open={showRegister}
        onOpenChange={setShowRegister}
        onSuccess={fetchBatches}
        branchId={currentBranchId}
      />

      {editingBatch && (
        <RegisterBatchDialog
          open={!!editingBatch}
          onOpenChange={(open) => !open && setEditingBatch(null)}
          onSuccess={fetchBatches}
          branchId={currentBranchId}
          batch={editingBatch}
        />
      )}
    </div>
  );
};

export default LivestockIntakeTab;
