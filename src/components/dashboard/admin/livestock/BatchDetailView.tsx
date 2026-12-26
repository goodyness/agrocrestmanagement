import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowLeft, Plus, Sparkles, CheckCircle, Clock, AlertTriangle, Loader2, DollarSign, Skull, TrendingDown, Handshake, Wallet, Lock, Unlock, Calendar, ClipboardList, Egg, Wheat, Scale, BarChart3, Droplets, FileText, Calculator, QrCode, History, Info, X, MoreHorizontal, Edit2, Download, Search, MessageCircle, Image as ImageIcon } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import AddCareLogDialog from "./AddCareLogDialog";
import CareLogsView from "./CareLogsView";
import TreatmentCoursesWidget from "./TreatmentCoursesWidget";
import CareCostAnalytics from "./CareCostAnalytics";
import WithdrawalWarning from "./WithdrawalWarning";
import BatchPnLBreakdown from "./BatchPnLBreakdown";
import PartnerProfitShareWidget from "./PartnerProfitShareWidget";
import PartnerExpenseBreakdown from "./PartnerExpenseBreakdown";

import ActivityTimeline from "./ActivityTimeline";
import BatchFinancialsCard from "./BatchFinancialsCard";
import BatchSalesTab from "./BatchSalesTab";
import BatchFcrTab from "./BatchFcrTab";
import BatchProjectionCard from "./BatchProjectionCard";
import BatchAnalyticsCharts from "./BatchAnalyticsCharts";
import BatchFeedIntakeTab from "./BatchFeedIntakeTab";
import BatchEggProductionTab from "./BatchEggProductionTab";
import AdjustBirdCountDialog from "./AdjustBirdCountDialog";
import BatchClosureWizard from "./BatchClosureWizard";
import MortalityPhotoPicker from "@/components/dashboard/shared/MortalityPhotoPicker";
import { UploadedMortalityPhoto } from "@/lib/photoUpload";
import BatchDocumentsTab from "./BatchDocumentsTab";
import BatchWaterTab from "./BatchWaterTab";
import BatchWhatIfTab from "./BatchWhatIfTab";
import BatchTraceTab from "./BatchTraceTab";
import { getBatchDisplayName } from "@/lib/batchName";
import { exportToCSV } from "@/lib/exportUtils";
import { buildBatchSummaryWhatsAppText, buildWhatsAppUrl } from "@/lib/whatsappShare";
import { clearFormDraft, loadFormDraft, saveFormDraft } from "@/lib/formDraft";
import PaginationControls from "@/components/PaginationControls";
import { usePagination } from "@/hooks/usePagination";

interface Props {
  batch: any;
  initialTab?: string;
  onBack: () => void;
  managerMode?: boolean;
}

const CARE_TYPE_COLORS: Record<string, string> = {
  vaccination: "bg-blue-500",
  medication: "bg-red-500",
  feeding: "bg-green-500",
  supplement: "bg-yellow-500",
  deworming: "bg-purple-500",
  vitamin: "bg-orange-500",
  observation: "bg-muted-foreground",
  other: "bg-muted-foreground",
};

const BatchDetailView = ({ batch, initialTab, onBack, managerMode = false }: Props) => {
  const [careLogs, setCareLogs] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [aiSuggestions, setAiSuggestions] = useState<any>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [showAddCare, setShowAddCare] = useState(false);
  const [batchData, setBatchData] = useState(batch);
  const [partnerLink, setPartnerLink] = useState<any | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  // Production cycle closure
  const [showClosure, setShowClosure] = useState(false);
  const [closure, setClosure] = useState<any | null>(null);
  const [weeksToRaise, setWeeksToRaise] = useState<number | null>(null);
  const [showCycleReminder, setShowCycleReminder] = useState(false);
  const [showClosedModal, setShowClosedModal] = useState(false);
  const [showReopenConfirm, setShowReopenConfirm] = useState(false);
  const [reopening, setReopening] = useState(false);

  const fetchClosureState = async () => {
    const [{ data: c }, { data: proj }] = await Promise.all([
      supabase.from("batch_closures").select("id, submitted_at").eq("batch_id", batch.id).maybeSingle(),
      supabase.from("batch_projections").select("weeks_to_raise").eq("batch_id", batch.id).maybeSingle(),
    ]);
    setClosure(c || null);
    const wks = proj?.weeks_to_raise ? Number(proj.weeks_to_raise) : null;
    setWeeksToRaise(wks);
  };

  useEffect(() => {
    fetchClosureState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batch.id]);

  const currentAgeWeeks = Number(batchData?.age_weeks || 0);
  const cycleClosed = Boolean(closure || batchData?.production_closed_at);
  const cycleOverdue = !cycleClosed && weeksToRaise !== null && currentAgeWeeks >= weeksToRaise;

  const handleReopenClick = () => {
    if (!isAdmin) {
      setShowClosedModal(true);
    } else {
      setShowReopenConfirm(true);
    }
  };

  const handleConfirmReopen = async () => {
    setReopening(true);
    await supabase.from("batch_closures").delete().eq("batch_id", batch.id);
    const { error } = await supabase
      .from("livestock_batches")
      .update({ production_closed_at: null, production_closed_by: null, is_active: true } as any)
      .eq("id", batch.id);

    setReopening(false);
    if (error) {
      toast.error("Failed to reopen production cycle: " + error.message);
    } else {
      toast.success("Production cycle reopened successfully!");
      setShowReopenConfirm(false);
      setClosure(null);
      refreshBatch();
    }
  };

  useEffect(() => {
    if (cycleOverdue && !managerMode) setShowCycleReminder(true);
  }, [batch.id, cycleOverdue, managerMode]);

  const [availabilityEvents, setAvailabilityEvents] = useState<any[]>([]);
  const [showConfirmAvailable, setShowConfirmAvailable] = useState(false);
  const [confirmingAvailable, setConfirmingAvailable] = useState(false);

  // Expenses state (with draft auto-save & search/filter)
  const expenseDraftKey = `agrocrest_draft_expense_${batch.id}`;
  const initialExpenseDraft = loadFormDraft(expenseDraftKey, {
    expenseType: "",
    expenseAmount: "",
    expenseDescription: "",
    expenseDate: new Date().toISOString().split("T")[0],
  });
  const [expenses, setExpenses] = useState<any[]>([]);
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [expenseType, setExpenseType] = useState(initialExpenseDraft.expenseType);
  const [expenseAmount, setExpenseAmount] = useState(initialExpenseDraft.expenseAmount);
  const [expenseDescription, setExpenseDescription] = useState(initialExpenseDraft.expenseDescription);
  const [expenseDate, setExpenseDate] = useState(initialExpenseDraft.expenseDate);
  const [addingExpense, setAddingExpense] = useState(false);
  const [expenseSearch, setExpenseSearch] = useState("");
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState("all");

  // Mortality state (with draft auto-save & photo lightbox)
  const mortalityDraftKey = `agrocrest_draft_mortality_${batch.id}`;
  const initialMortalityDraft = loadFormDraft(mortalityDraftKey, {
    mortalityQuantity: "",
    mortalityReason: "",
    mortalityDate: new Date().toISOString().split("T")[0],
    mortalityNotes: "",
  });
  const [mortalityRecords, setMortalityRecords] = useState<any[]>([]);
  const [showAddMortality, setShowAddMortality] = useState(false);
  const [mortalityQuantity, setMortalityQuantity] = useState(initialMortalityDraft.mortalityQuantity);
  const [mortalityReason, setMortalityReason] = useState(initialMortalityDraft.mortalityReason);
  const [mortalityDate, setMortalityDate] = useState(initialMortalityDraft.mortalityDate);
  const [mortalityNotes, setMortalityNotes] = useState(initialMortalityDraft.mortalityNotes);
  const [mortalityPhotos, setMortalityPhotos] = useState<UploadedMortalityPhoto[]>([]);
  const [addingMortality, setAddingMortality] = useState(false);
  const [mortalityLightboxUrl, setMortalityLightboxUrl] = useState<string | null>(null);
  const [fabOpen, setFabOpen] = useState(false);

  useEffect(() => {
    if (expenseType || expenseAmount || expenseDescription) {
      saveFormDraft(expenseDraftKey, { expenseType, expenseAmount, expenseDescription, expenseDate });
    }
  }, [expenseDraftKey, expenseType, expenseAmount, expenseDescription, expenseDate]);

  useEffect(() => {
    if (mortalityQuantity || mortalityReason || mortalityNotes) {
      saveFormDraft(mortalityDraftKey, { mortalityQuantity, mortalityReason, mortalityDate, mortalityNotes });
    }
  }, [mortalityDraftKey, mortalityQuantity, mortalityReason, mortalityDate, mortalityNotes]);

  const fetchCareLogs = async () => {
    const { data } = await supabase
      .from("livestock_care_logs")
      .select("*, profiles:administered_by(name)")
      .eq("batch_id", batch.id)
      .order("care_date", { ascending: false });
    setCareLogs(data || []);
  };

  const fetchTemplates = async () => {
    let query = supabase
      .from("livestock_care_templates")
      .select("*")
      .eq("species", batch.species)
      .order("week_number")
      .order("sort_order");

    if (batch.species_type) query = query.eq("species_type", batch.species_type);

    const { data } = await query;
    setTemplates(data || []);
  };

  const fetchExpenses = async () => {
    const { data } = await supabase
      .from("miscellaneous_expenses")
      .select("*, profiles:created_by(name)")
      .eq("batch_id", batch.id)
      .order("date", { ascending: false });
    setExpenses(data || []);
  };

  const fetchMortality = async () => {
    const { data } = await supabase
      .from("mortality_records")
      .select("*, profiles:recorded_by(name), livestock_categories(name)")
      .eq("batch_id", batch.id)
      .order("date", { ascending: false });
    setMortalityRecords(data || []);
  };

  const refreshBatch = async () => {
    const { data } = await supabase
      .from("livestock_batches")
      .select("*")
      .eq("id", batch.id)
      .single();
    if (data) setBatchData(data);
  };

  const fetchAvailabilityEvents = async () => {
    const { data } = await supabase
      .from("batch_availability_events" as any)
      .select("*")
      .eq("batch_id", batch.id)
      .order("created_at", { ascending: false });
    const rows = ((data as any[]) || []);
    const ids = [...new Set(rows.map((r) => r.changed_by).filter(Boolean))];
    let names: Record<string, string> = {};
    if (ids.length) {
      const { data: profs } = await supabase.from("profiles").select("id, user_id, name").or(`id.in.(${ids.join(",")}),user_id.in.(${ids.join(",")})`);
      (profs || []).forEach((p: any) => { names[p.id] = p.name; if (p.user_id) names[p.user_id] = p.name; });
    }
    setAvailabilityEvents(rows.map((r) => ({ ...r, profiles: r.changed_by ? { name: names[r.changed_by] } : null })));
  };

  useEffect(() => {
    fetchCareLogs();
    fetchTemplates();
    fetchExpenses();
    fetchMortality();
    fetchAvailabilityEvents();
    supabase
      .from("partner_batches")
      .select("*, partners(id, phone, notes, profile_id, profiles!partners_profile_id_fkey(name, email))")
      .eq("batch_id", batch.id)
      .maybeSingle()
      .then(({ data }) => setPartnerLink(data));
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return setIsAdmin(false);
      const { data } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
      setIsAdmin(data?.role === "admin");
    })();
  }, [batch.id]);


  // Budget threshold alerts (fire once per level per view)
  const [budgetAlertLevel, setBudgetAlertLevel] = useState<0 | 80 | 100>(0);
  useEffect(() => {
    const budget = Number(batchData.budget || 0);
    if (budget <= 0) return;
    const spent = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
    const pct = (spent / budget) * 100;
    if (pct >= 100 && budgetAlertLevel < 100) {
      toast.error(`⚠️ Batch is OVER budget (₦${(spent - budget).toLocaleString()} over)`, { duration: 6000 });
      setBudgetAlertLevel(100);
    } else if (pct >= 80 && budgetAlertLevel < 80) {
      toast.warning(`Batch has used ${pct.toFixed(0)}% of budget`, { duration: 5000 });
      setBudgetAlertLevel(80);
    }
  }, [expenses, batchData.budget, budgetAlertLevel]);

  // Weekly FCR reminder — prompt whenever the last feeding check is 7+ days old
  const isLayerChicken = batch.species === "chicken" && batch.species_type === "layer";
  const pill2Id = isLayerChicken ? "eggs" : "fcr";
  const [activeTab, setActiveTab] = useState(initialTab || "overview");
  const [slot3Tab, setSlot3Tab] = useState(
    initialTab && initialTab !== "overview" && initialTab !== pill2Id ? initialTab : "schedule"
  );
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);

  const navigateDetailTab = (tabId: string) => {
    if (tabId !== "overview" && tabId !== pill2Id) {
      setSlot3Tab(tabId);
    }
    setActiveTab(tabId);
  };
  const [showAdjustCount, setShowAdjustCount] = useState(false);
  const [fcrDue, setFcrDue] = useState(false);
  const [fcrLastDate, setFcrLastDate] = useState<string | null>(null);
  const checkFcrDue = async () => {
    // FCR is calculated automatically when a daily feed rate exists — no manual check needed
    const { count: rateCount } = await supabase
      .from("batch_feed_intake")
      .select("id", { count: "exact", head: true })
      .eq("batch_id", batch.id);
    if ((rateCount || 0) > 0) { setFcrDue(false); return; }
    const { data } = await supabase
      .from("batch_fcr_records" as any)
      .select("record_date")
      .eq("batch_id", batch.id)
      .order("record_date", { ascending: false })
      .limit(1);
    const lastDate = (data as any[])?.[0]?.record_date || null;
    setFcrLastDate(lastDate);
    if (!lastDate) {
      setFcrDue(Boolean(batchData.is_active) && (batchData.age_weeks || 0) >= 1);
    } else {
      const days = Math.floor((Date.now() - new Date(lastDate).getTime()) / 86400000);
      setFcrDue(Boolean(batchData.is_active) && days >= 7);
    }
  };
  useEffect(() => { checkFcrDue(); }, [batch.id, batchData.age_weeks, batchData.is_active]);


  const getAiSuggestions = async () => {
    setLoadingAi(true);
    try {
      const recentCare = careLogs.slice(0, 5).map((l) => `${l.care_date}: ${l.care_type} - ${l.description}`).join("; ");
      
      const { data, error } = await supabase.functions.invoke("livestock-care-suggestions", {
        body: {
          species: batch.species,
          speciesType: batch.species_type,
          stage: batch.stage,
          ageWeeks: batch.age_weeks,
          source: batch.source,
          currentCareHistory: recentCare || "No care recorded yet",
        },
      });

      if (error) throw error;
      setAiSuggestions(data);
    } catch (e: any) {
      toast.error("Failed to get AI suggestions: " + (e.message || "Unknown error"));
    }
    setLoadingAi(false);
  };

  const updateBatch = async (updates: Record<string, any>) => {
    const { error } = await supabase
      .from("livestock_batches")
      .update(updates)
      .eq("id", batch.id);
    if (error) {
      toast.error("Failed to update batch");
    } else {
      setBatchData({ ...batchData, ...updates });
      toast.success("Batch updated");
    }
  };

  const markAsLaying = () => {
    updateBatch({
      has_started_laying: true,
      laying_start_date: new Date().toISOString().split("T")[0],
      stage: "laying",
    });
  };

  // Handle add expense
  const handleAddExpense = async () => {
    if (!expenseType || !expenseAmount) return;
    setAddingExpense(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { toast.error("Not logged in"); setAddingExpense(false); return; }

    const { error } = await supabase.from("miscellaneous_expenses").insert({
      expense_type: expenseType,
      amount: Number(expenseAmount),
      description: expenseDescription || `${batchData.species_type || batchData.species} batch expense`,
      created_by: user.id,
      date: expenseDate,
      branch_id: batch.branch_id,
      batch_id: batch.id,
    });

    if (error) { toast.error("Failed to add expense"); }
    else {
      toast.success("Expense recorded");
      clearFormDraft(expenseDraftKey);
      setShowAddExpense(false);
      setExpenseType("");
      setExpenseAmount("");
      setExpenseDescription("");
      fetchExpenses();
    }
    setAddingExpense(false);
  };

  // Handle add mortality
  const handleAddMortality = async () => {
    if (!mortalityQuantity || !mortalityReason) {
      toast.error("Please fill in quantity and reason (reason is required)");
      return;
    }
    if (mortalityNotes.trim().length < 20) {
      toast.error("Please write a detailed note of what happened and your observations (at least 20 characters).");
      return;
    }
    if (mortalityPhotos.length === 0) {
      toast.error("At least one photo of the dead animal is required.");
      return;
    }
    // Category is auto-attached by DB trigger; no manual check required.
    const qty = Number(mortalityQuantity);
    if (qty <= 0 || qty > batchData.current_quantity) {
      toast.error(`Quantity must be between 1 and ${batchData.current_quantity}`);
      return;
    }
    setAddingMortality(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { toast.error("Not logged in"); setAddingMortality(false); return; }

    // Ensure a livestock_category_id is available (DB trigger creates one on batch insert/update,
    // but stale local state may still be null). Fetch the freshest value first.
    let categoryId = batchData.livestock_category_id as string | null;
    if (!categoryId) {
      const { data: fresh } = await supabase
        .from("livestock_batches")
        .select("livestock_category_id")
        .eq("id", batch.id)
        .single();
      categoryId = fresh?.livestock_category_id || null;
    }
    if (!categoryId) {
      toast.error("Could not resolve a livestock category for this batch. Try editing the batch and saving again.");
      setAddingMortality(false);
      return;
    }

    const { error } = await supabase.from("mortality_records").insert({
      livestock_category_id: categoryId,
      batch_id: batch.id,
      quantity_dead: qty,
      reason: mortalityReason,
      observation_notes: mortalityNotes.trim(),
      date: mortalityDate,
      recorded_by: user.id,
      branch_id: batch.branch_id,
      photo_url: mortalityPhotos[0].url,
      photo_urls: mortalityPhotos.map((p) => p.url),
      photo_hashes: mortalityPhotos.map((p) => p.hash),
    });

    if (error) { toast.error("Failed to record mortality: " + error.message); }
    else {
      toast.success(`${qty} mortality recorded. Batch quantity updated.`);
      clearFormDraft(mortalityDraftKey);
      setShowAddMortality(false);
      setMortalityQuantity("");
      setMortalityReason("");
      setMortalityNotes("");
      setMortalityPhotos([]);
      fetchMortality();
      refreshBatch();
    }
    setAddingMortality(false);
  };

  const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
  const totalMortality = mortalityRecords.reduce((sum, m) => sum + Number(m.quantity_dead), 0);
  const purchaseCost = Number(batchData.total_cost || 0);
  const totalInvestment = purchaseCost + totalExpenses;

  const expenseCategories = useMemo(
    () => Array.from(new Set(expenses.map((e: any) => e.expense_type).filter(Boolean))).sort(),
    [expenses]
  );

  const filteredExpenses = useMemo(() => {
    const q = expenseSearch.trim().toLowerCase();
    return expenses.filter((e: any) => {
      if (expenseCategoryFilter !== "all" && e.expense_type !== expenseCategoryFilter) return false;
      if (!q) return true;
      return [e.expense_type, e.description, e.profiles?.name, e.date]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [expenses, expenseSearch, expenseCategoryFilter]);

  const {
    currentPage: expensePage,
    totalPages: expenseTotalPages,
    paginatedRange: expenseRange,
    goToPage: goToExpensePage,
    getPageNumbers: getExpensePageNumbers,
  } = usePagination({
    totalItems: filteredExpenses.length,
    itemsPerPage: 10,
  });
  const pagedExpenses = filteredExpenses.slice(expenseRange.startIndex, expenseRange.endIndex);

  const {
    currentPage: mortalityPage,
    totalPages: mortalityTotalPages,
    paginatedRange: mortalityRange,
    goToPage: goToMortalityPage,
    getPageNumbers: getMortalityPageNumbers,
  } = usePagination({
    totalItems: mortalityRecords.length,
    itemsPerPage: 10,
  });
  const pagedMortality = mortalityRecords.slice(mortalityRange.startIndex, mortalityRange.endIndex);

  const handleExportExpensesCsv = () => {
    if (!filteredExpenses.length) { toast.info("No expenses to export"); return; }
    exportToCSV(
      filteredExpenses.map((e: any) => ({
        Date: e.date,
        Type: e.expense_type || "",
        Description: e.description || "",
        "Amount (NGN)": Number(e.amount || 0),
        "Recorded By": e.profiles?.name || "",
      })),
      `batch_expenses_${getBatchDisplayName(batchData).replace(/\s+/g, "_")}`
    );
    toast.success("Batch expenses exported to CSV");
  };

  const handleShareWhatsApp = () => {
    const msg = buildBatchSummaryWhatsAppText({
      batchName: getBatchDisplayName(batchData),
      speciesLabel: batchData.species_type || batchData.species,
      currentQuantity: Number(batchData.current_quantity || 0),
      initialQuantity: Number(batchData.quantity || 0),
      ageWeeks: Number(batchData.age_weeks || 0),
      totalMortality,
      totalInvestment,
      stage: batchData.stage,
    });
    window.open(buildWhatsAppUrl(msg), "_blank", "noopener,noreferrer");
  };

  const upcomingTemplates = templates.filter((t) => t.week_number >= (batchData.age_weeks || 0));
  const completedTemplates = templates.filter((t) => t.week_number < (batchData.age_weeks || 0));
  const currentWeekTemplates = templates.filter((t) => t.week_number === (batchData.age_weeks || 0));

  if (showClosure) {
    return (
      <BatchClosureWizard
        batch={batchData}
        onBack={() => setShowClosure(false)}
        onClosed={() => { setClosure({} as any); refreshBatch(); }}
        onReopened={() => { setClosure(null); refreshBatch(); }}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Modal for non-admin attempting to open closed production */}
      <Dialog open={showClosedModal} onOpenChange={setShowClosedModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Lock className="h-5 w-5" /> Production Cycle Closed
            </DialogTitle>
            <DialogDescription className="pt-2 text-base font-medium text-foreground">
              You cannot open or modify this production cycle because it is marked closed.
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This batch has already been closed. Only a system administrator can reopen a closed production cycle.
          </p>
          <DialogFooter>
            <Button onClick={() => setShowClosedModal(false)}>Understand</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation modal for admin reopening production */}
      <Dialog open={showReopenConfirm} onOpenChange={setShowReopenConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-primary">
              <Unlock className="h-5 w-5" /> Reopen Production Cycle?
            </DialogTitle>
            <DialogDescription className="pt-2 text-sm text-muted-foreground">
              Are you sure you want to reopen this production cycle? This will restore the batch to active status and remove the closing report snapshot.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setShowReopenConfirm(false)} disabled={reopening}>Cancel</Button>
            <Button onClick={handleConfirmReopen} disabled={reopening}>
              {reopening ? "Reopening..." : "Reopen Cycle"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Overdue cycle reminder */}
      <Dialog open={showCycleReminder} onOpenChange={setShowCycleReminder}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark this production cycle closed</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This batch has passed the {weeksToRaise} weeks it was planned to be raised for
            (currently {batchData.age_weeks} weeks old). Close the cycle to review expenses,
            record the final sales and generate the closing report.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCycleReminder(false)}>Cancel</Button>
            <Button onClick={() => { setShowCycleReminder(false); setShowClosure(true); }}>Close production</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="rounded-2xl border bg-card p-4 shadow-sm space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <Button variant="ghost" size="icon" className="h-9 w-9 rounded-full shrink-0 bg-muted/60" onClick={onBack} aria-label="Back">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold truncate">
                {getBatchDisplayName(batchData)}
              </h2>
              <p className="text-xs text-muted-foreground truncate">
                <span className="capitalize">{batchData.species_type || batchData.species}</span> • {batchData.current_quantity} animals • Week {batchData.age_weeks}
                {batchData.stage ? ` • ${batchData.stage.replace(/_/g, " ")}` : ""}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              size="icon"
              variant="ghost"
              className="h-9 w-9 rounded-full bg-muted/60 shrink-0"
              onClick={handleShareWhatsApp}
              title="Share batch summary on WhatsApp"
              aria-label="Share batch summary on WhatsApp"
            >
              <MessageCircle className="h-4 w-4 text-emerald-600" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-9 w-9 rounded-full bg-muted/60 shrink-0"
              onClick={() => navigateDetailTab("info")}
              aria-label="Batch details"
            >
              {managerMode ? <Info className="h-4 w-4 text-primary" /> : <Edit2 className="h-4 w-4 text-primary" />}
            </Button>
          </div>
        </div>

        {!managerMode && (
          <div className="flex w-full flex-wrap gap-2">
            <Button size="sm" variant="outline" className="rounded-full text-xs h-8" onClick={() => setShowAdjustCount(true)}>
              Adjust {batchData.species === "chicken" ? "bird" : "animal"} count
            </Button>
            {batchData.species === "chicken" && batchData.species_type === "layer" && !batchData.has_started_laying && (
              <Button size="sm" variant="outline" className="rounded-full text-xs h-8" onClick={markAsLaying}>
                🥚 Mark as Laying
              </Button>
            )}
          </div>
        )}
      </div>

      <AdjustBirdCountDialog
        open={showAdjustCount}
        onOpenChange={setShowAdjustCount}
        batch={batchData}
        noun={batchData.species === "chicken" ? "birds" : "animals"}
        onSaved={refreshBatch}
      />

      {/* Confirm-available dialog */}
      <Dialog open={showConfirmAvailable} onOpenChange={setShowConfirmAvailable}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm stock arrival</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <p className="text-muted-foreground">
              You're confirming that the animals for this batch have physically arrived. We'll apply these values:
            </p>
            <div className="rounded-md border p-3 space-y-1 bg-muted/40">
              <div className="flex justify-between"><span className="text-muted-foreground">Expected quantity</span><b>{batchData.quantity}</b></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Source</span><b>{batchData.expected_source || batchData.source || "—"}</b></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Cost / unit</span><b>{(batchData.expected_cost_per_unit || batchData.cost_per_unit) ? "₦" + Number(batchData.expected_cost_per_unit || batchData.cost_per_unit).toLocaleString() : "—"}</b></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Acquisition date</span><b>{new Date().toLocaleDateString()}</b></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Age reset to</span><b>0 weeks</b></div>
            </div>
            <p className="text-xs text-muted-foreground">
              After confirming, an admin can still edit exact figures from the batch edit dialog if the actuals differ from the expected values.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowConfirmAvailable(false)} disabled={confirmingAvailable}>Cancel</Button>
            <Button
              disabled={confirmingAvailable}
              onClick={async () => {
                setConfirmingAvailable(true);
                const { error } = await (supabase as any).rpc("confirm_stock_available", { _batch_id: batch.id });
                if (error) toast.error(error.message || "Failed to confirm");
                else {
                  toast.success("Stock marked available — age counting started");
                  setShowConfirmAvailable(false);
                  refreshBatch();
                  fetchAvailabilityEvents();
                }
                setConfirmingAvailable(false);
              }}
            >
              {confirmingAvailable ? "Confirming..." : "Yes, stock has arrived"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Tabs value={activeTab} onValueChange={navigateDetailTab}>
        {/* 4-Pill Swappable Navigation Row: Overview | Eggs/FCR | [Slot 3] | More */}
        {(() => {
          const isLayer = batchData.species === "chicken" && batchData.species_type === "layer";
          const swappableTabs = [
            { id: "schedule", shortLabel: "Schedule", label: "Care Schedule", group: "Daily operation", icon: Calendar },
            { id: "logs", shortLabel: "Care Logs", label: "Care Logs", group: "Daily operation", icon: ClipboardList },
            { id: "mortality", shortLabel: `Mortality (${totalMortality})`, label: `Mortality (${totalMortality})`, group: "Daily operation", icon: Skull },
            { id: "water", shortLabel: "Water", label: "Water Intake", group: "Daily operation", icon: Droplets },
            ...(isLayer
              ? [
                  { id: "feedprofit", shortLabel: "Feed & Profit", label: "Feed & Profit", group: "Production & Feed", icon: Wheat },
                  { id: "fcr", shortLabel: "FCR", label: "FCR & Feeding", group: "Production & Feed", icon: Scale },
                ]
              : [
                  { id: "fcr", shortLabel: "Feed & FCR", label: "FCR & Feeding", group: "Production & Feed", icon: Scale },
                ]),
            { id: "sales", shortLabel: "Sales", label: "Sales", group: "Finance & Analytics", icon: DollarSign },
            { id: "expenses", shortLabel: "Expenses", label: "Expenses", group: "Finance & Analytics", icon: Wallet },
            { id: "analytics", shortLabel: "Analytics", label: "Analytics", group: "Finance & Analytics", icon: BarChart3 },
            { id: "whatif", shortLabel: "What-if", label: "What-if Profit", group: "Finance & Analytics", icon: Calculator },
            { id: "timeline", shortLabel: "Timeline", label: "Timeline", group: "Batch & Insights", icon: History },
            { id: "documents", shortLabel: "Docs", label: "Documents", group: "Batch & Insights", icon: FileText },
            { id: "trace", shortLabel: "Batch QR", label: "Batch QR", group: "Batch & Insights", icon: QrCode },
            { id: "ai", shortLabel: "AI", label: "AI Suggestions", group: "Batch & Insights", icon: Sparkles },
            { id: "info", shortLabel: "Details", label: "Batch Details", group: "Batch & Insights", icon: Info },
          ];
          const slot3Meta = swappableTabs.find((t) => t.id === slot3Tab) || swappableTabs[0];
          const pills = [
            { id: "overview", label: "Overview" },
            { id: pill2Id, label: isLayer ? "Eggs" : "Feed & FCR" },
            { id: slot3Meta.id, label: slot3Meta.shortLabel },
          ];
          const groups = ["Daily operation", "Production & Feed", "Finance & Analytics", "Batch & Insights"];

          return (
            <>
              <div className="grid grid-cols-4 sm:flex sm:items-center gap-2 mb-3">
                {pills.map((pill) => {
                  const selected = activeTab === pill.id;
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setActiveTab(pill.id)}
                      className={`h-9 sm:px-5 rounded-full text-xs font-medium transition border truncate px-2 ${
                        selected
                          ? "bg-primary border-primary text-primary-foreground shadow-sm"
                          : "bg-card border-border text-foreground hover:bg-muted/60"
                      }`}
                    >
                      {pill.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setMoreSheetOpen(true)}
                  className="h-9 sm:px-4 rounded-full text-xs font-medium bg-card border border-border text-foreground hover:bg-muted/60 transition inline-flex items-center justify-center gap-1 px-2"
                >
                  <MoreHorizontal className="w-3.5 h-3.5" />
                  <span>More</span>
                </button>
              </div>

              {moreSheetOpen && (
                <div
                  className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/45 backdrop-blur-[2px]"
                  onClick={() => setMoreSheetOpen(false)}
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="w-full sm:max-w-[440px] max-h-[82dvh] bg-background rounded-t-[24px] sm:rounded-[24px] shadow-2xl flex flex-col overflow-hidden border border-border"
                  >
                    <div className="relative flex items-center justify-center pt-3 pb-1">
                      <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
                      <button
                        type="button"
                        onClick={() => setMoreSheetOpen(false)}
                        aria-label="Close More tabs"
                        className="absolute right-4 top-2.5 w-7 h-7 rounded-full bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="overflow-y-auto px-4 pt-2 pb-6 space-y-5">
                      {groups.map((groupName) => {
                        const items = swappableTabs.filter((t) => t.group === groupName && t.id !== slot3Meta.id);
                        if (items.length === 0) return null;
                        return (
                          <div key={groupName} className="space-y-2.5">
                            <p className="text-xs font-medium text-muted-foreground">{groupName}</p>
                            <div className="grid grid-cols-3 gap-2.5">
                              {items.map((tab) => {
                                const Icon = tab.icon;
                                return (
                                  <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => {
                                      navigateDetailTab(tab.id);
                                      setMoreSheetOpen(false);
                                    }}
                                    className="flex flex-col items-center gap-1.5 group"
                                  >
                                    <div className="w-full h-16 rounded-2xl bg-muted/70 group-hover:bg-primary/10 flex items-center justify-center transition">
                                      <Icon className="w-5 h-5 text-foreground group-hover:text-primary" />
                                    </div>
                                    <span className="text-[11px] font-semibold text-center leading-tight">
                                      {tab.label}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </>
          );
        })()}

        <TabsContent value="overview" className="space-y-4">
          <WithdrawalWarning logs={careLogs} />

          {batchData.availability_status === "pending" && (() => {
            const overdue = batchData.expected_arrival_date && new Date(batchData.expected_arrival_date) < new Date(new Date().toDateString());
            const daysLate = overdue
              ? Math.floor((Date.now() - new Date(batchData.expected_arrival_date).getTime()) / 864e5)
              : 0;
            return (
              <Card className={`rounded-[22px] ${overdue ? "border-destructive/60 bg-destructive/5" : "border-amber-500/50 bg-amber-500/5"}`}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <Badge variant="outline" className={overdue ? "border-destructive text-destructive" : "border-amber-500 text-amber-700 dark:text-amber-400"}>
                          {overdue ? `⏰ Overdue ${daysLate}d` : "Stock Pending"}
                        </Badge>
                        <p className="font-semibold text-sm">
                          {overdue ? "Expected stock has not arrived yet" : "Awaiting stock arrival"}
                        </p>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Age is frozen at 0 until you confirm the stock is on hand.
                        {batchData.expected_source && <> Expected from <b>{batchData.expected_source}</b>.</>}
                        {batchData.expected_arrival_date && <> Due <b>{new Date(batchData.expected_arrival_date).toLocaleDateString()}</b>.</>}
                        {batchData.expected_cost_per_unit && <> Est. ₦{Number(batchData.expected_cost_per_unit).toLocaleString()}/unit.</>}
                      </p>
                    </div>
                    {!managerMode && (
                      <Button size="sm" className="rounded-xl" onClick={() => setShowConfirmAvailable(true)}>
                        ✅ Mark Stock Available
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })()}

          {fcrDue && (
            <Card className="rounded-[22px] border-amber-500/40 bg-amber-500/5">
              <CardContent className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="text-xs">
                  <b>Weekly feeding check due.</b>{" "}
                  {fcrLastDate ? `Last FCR entry was ${fcrLastDate}.` : "No FCR entry recorded for this batch yet."}{" "}
                  Record sample weights and feed used to keep FCR tracking accurate.
                </p>
                <Button size="sm" className="rounded-xl shrink-0" onClick={() => navigateDetailTab("fcr")}>Record FCR now</Button>
              </CardContent>
            </Card>
          )}

          {/* Modern Summary Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="rounded-[22px] bg-muted/50 dark:bg-card border border-border p-3.5 text-center">
              <p className="text-lg font-bold">{batchData.current_quantity}</p>
              <p className="text-[11px] text-muted-foreground">Current Count</p>
            </div>
            <div className="rounded-[22px] bg-muted/50 dark:bg-card border border-border p-3.5 text-center">
              <p className="text-lg font-bold">{batchData.age_weeks} wks</p>
              <p className="text-[11px] text-muted-foreground">Age</p>
            </div>
            <div className="rounded-[22px] bg-muted/50 dark:bg-card border border-border p-3.5 text-center">
              <p className="text-lg font-bold text-destructive">{totalMortality}</p>
              <p className="text-[11px] text-muted-foreground">Deaths</p>
            </div>
            <div className="rounded-[22px] bg-muted/50 dark:bg-card border border-border p-3.5 text-center">
              <p className="text-lg font-bold text-amber-600">₦{totalInvestment.toLocaleString()}</p>
              <p className="text-[11px] text-muted-foreground">Total Spent</p>
            </div>
            <div className="col-span-2 md:col-span-1 rounded-[22px] bg-muted/50 dark:bg-card border border-border p-3.5 text-center">
              <p className="text-lg font-bold">{currentWeekTemplates.length}</p>
              <p className="text-[11px] text-muted-foreground">Due This Week</p>
            </div>
          </div>

          {/* Budget widget */}
          {Number(batchData.budget || 0) > 0 && (() => {
            const budget = Number(batchData.budget || 0);
            const spent = totalExpenses;
            const remaining = budget - spent;
            const pct = budget > 0 ? Math.min(100, (spent / budget) * 100) : 0;
            const over = remaining < 0;
            return (
              <Card className={`rounded-[22px] ${over ? "border-destructive/50 bg-destructive/5" : "border-primary/30 bg-primary/5"}`}>
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Wallet className={`h-4 w-4 ${over ? "text-destructive" : "text-primary"}`} />
                      <p className="font-semibold text-sm">Batch Budget</p>
                    </div>
                    <Badge variant={over ? "destructive" : "secondary"} className="text-xs">
                      {pct.toFixed(0)}% used
                    </Badge>
                  </div>
                  <Progress value={Math.min(100, pct)} className={over ? "bg-destructive/20" : ""} />
                  <div className="flex items-center justify-between text-xs flex-wrap gap-1">
                    <span className="text-muted-foreground">Spent: ₦{spent.toLocaleString()}</span>
                    <span className="text-muted-foreground">Budget: ₦{budget.toLocaleString()}</span>
                    <span className={`font-semibold ${over ? "text-destructive" : "text-primary"}`}>
                      {over ? `Over by ₦${Math.abs(remaining).toLocaleString()}` : `Remaining: ₦${remaining.toLocaleString()}`}
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })()}

          {/* Production Cycle Card */}
          <Card className={`rounded-[22px] ${cycleOverdue ? "border-destructive/60 bg-destructive/5" : "border-primary/30 bg-primary/5"}`}>
            <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold text-sm">
                  {cycleClosed ? "Production cycle closed" : cycleOverdue ? "Production cycle is due for closure" : "Production cycle"}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {cycleClosed
                    ? "View and download the submitted closing report."
                    : weeksToRaise !== null
                      ? `Planned for ${weeksToRaise} weeks • Current age ${currentAgeWeeks} weeks`
                      : "You can close this batch whenever its production cycle is complete."}
                </p>
              </div>
              {!managerMode && (
                <div className="flex gap-2 flex-wrap w-full sm:w-auto">
                  <Button
                    size="sm"
                    className="w-full shrink-0 sm:w-auto rounded-xl"
                    variant={cycleClosed ? "outline" : cycleOverdue ? "destructive" : "default"}
                    onClick={() => setShowClosure(true)}
                  >
                    {cycleClosed ? "View closure report" : "Close production"}
                  </Button>
                  {cycleClosed && (
                    <Button
                      size="sm"
                      className="w-full shrink-0 sm:w-auto rounded-xl"
                      variant="outline"
                      onClick={handleReopenClick}
                    >
                      <Unlock className="h-4 w-4 mr-1 text-primary" /> Reopen Production
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Partner details */}
          {partnerLink && partnerLink.partners && (
            <Card className="rounded-[22px] border-primary/30 bg-gradient-to-br from-primary/5 to-transparent">
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-full bg-primary/15 flex items-center justify-center shrink-0">
                    <Handshake className="h-5 w-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-sm">{partnerLink.partners.profiles?.name}</p>
                      <Badge variant="secondary" className="text-xs">Investment Partner</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">{partnerLink.partners.profiles?.email}</p>
                    {partnerLink.partners.phone && (
                      <p className="text-xs text-muted-foreground">📞 {partnerLink.partners.phone}</p>
                    )}
                    <div className="flex gap-2 mt-2 flex-wrap">
                      <Badge variant="outline" className="text-xs">Ownership: {partnerLink.share_percentage}%</Badge>
                      <Badge variant="outline" className="text-xs">Profit Share: {partnerLink.profit_share_percentage ?? partnerLink.share_percentage}%</Badge>
                      <Badge variant="outline" className="text-xs">Invested: ₦{Number(partnerLink.investment_amount).toLocaleString()}</Badge>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {partnerLink && (
            <PartnerProfitShareWidget
              partnerLink={partnerLink}
              totalRevenue={0}
              totalCost={totalInvestment}
            />
          )}

          <BatchFinancialsCard batchId={batch.id} />
          <BatchProjectionCard batchId={batch.id} batch={batchData} isAdmin={isAdmin && !managerMode} />
        </TabsContent>

        <TabsContent value="sales" className="space-y-3">
          <BatchSalesTab batch={batchData} onChange={refreshBatch} />
        </TabsContent>
        <TabsContent value="fcr" className="space-y-3">
          <BatchFcrTab batch={batchData} onSaved={() => { refreshBatch(); checkFcrDue(); }} />
        </TabsContent>
        <TabsContent value="analytics" className="space-y-3"><BatchAnalyticsCharts batchId={batch.id} /></TabsContent>
        <TabsContent value="water"><BatchWaterTab batch={batchData}/></TabsContent>
        <TabsContent value="documents"><BatchDocumentsTab batchId={batch.id} isAdmin={isAdmin && !managerMode}/></TabsContent>
        <TabsContent value="whatif"><BatchWhatIfTab batch={batchData}/></TabsContent>
        <TabsContent value="trace"><BatchTraceTab batch={batchData}/></TabsContent>
        {batchData.species === "chicken" && batchData.species_type === "layer" && (
          <>
            <TabsContent value="eggs" className="space-y-3">
              <BatchEggProductionTab batch={batchData} onBatchUpdated={refreshBatch} managerMode={managerMode} />
            </TabsContent>
            <TabsContent value="feedprofit" className="space-y-3">
              <BatchFeedIntakeTab batch={batchData} managerMode={managerMode} />
            </TabsContent>
          </>
        )}


        {/* ===== CARE SCHEDULE TAB ===== */}
        <TabsContent value="schedule" className="space-y-3">
          {currentWeekTemplates.length > 0 && (
            <Card className="border-destructive/30 bg-destructive/5">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-destructive" /> Due This Week (Week {batchData.age_weeks})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {currentWeekTemplates.map((t: any) => (
                  <div key={t.id} className="flex items-start gap-3 p-2 rounded bg-background">
                    <Badge className={`${CARE_TYPE_COLORS[t.care_type]} text-white text-xs`}>{t.care_type}</Badge>
                    <div className="flex-1">
                      <p className="font-medium text-sm">{t.title}</p>
                      <p className="text-xs text-muted-foreground">{t.description}</p>
                      {t.product_name && <p className="text-xs mt-1">💊 {t.product_name} {t.dosage ? `• ${t.dosage}` : ""}</p>}
                    </div>
                    {t.is_critical && <Badge variant="destructive" className="text-xs">Critical</Badge>}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <h3 className="font-semibold text-sm">Upcoming Schedule</h3>
          {upcomingTemplates.length === 0 ? (
            <p className="text-sm text-muted-foreground">No more scheduled tasks</p>
          ) : (
            <div className="space-y-2">
              {upcomingTemplates.slice(0, 15).map((t: any) => (
                <div key={t.id} className="flex items-start gap-3 p-3 rounded border">
                  <div className="text-center min-w-[50px]">
                    <p className="text-xs text-muted-foreground">Week</p>
                    <p className="font-bold">{t.week_number}</p>
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <Badge className={`${CARE_TYPE_COLORS[t.care_type]} text-white text-xs`}>{t.care_type}</Badge>
                      <p className="font-medium text-sm">{t.title}</p>
                      {t.is_critical && <Badge variant="destructive" className="text-xs">!</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">{t.description}</p>
                    {t.product_name && <p className="text-xs mt-1 text-primary">💊 {t.product_name} {t.dosage ? `• ${t.dosage}` : ""}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}

          {completedTemplates.length > 0 && (
            <>
              <h3 className="font-semibold text-sm mt-4 flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-primary" /> Past Schedule ({completedTemplates.length})
              </h3>
              <div className="space-y-1 opacity-60">
                {completedTemplates.map((t: any) => (
                  <div key={t.id} className="flex items-center gap-3 p-2 rounded border text-sm">
                    <span className="text-xs min-w-[40px]">Wk {t.week_number}</span>
                    <CheckCircle className="h-3 w-3 text-primary" />
                    <span>{t.title}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </TabsContent>

        {/* ===== CARE LOGS TAB ===== */}
        <TabsContent value="logs" className="space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="font-semibold text-sm">Care History</h3>
            <Button size="sm" onClick={() => setShowAddCare(true)}>
              <Plus className="h-4 w-4 mr-1" /> Log Care
            </Button>
          </div>

          <TreatmentCoursesWidget logs={careLogs} />
          <BatchPnLBreakdown batch={batchData} careLogs={careLogs} expenses={expenses} />
          <CareCostAnalytics logs={careLogs} currentQuantity={batchData.current_quantity} />
          <CareLogsView logs={careLogs} />
        </TabsContent>

        {/* ===== MORTALITY TAB ===== */}
        <TabsContent value="mortality" className="space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="font-semibold text-sm">Mortality Records</h3>
            <Button size="sm" variant="destructive" onClick={() => setShowAddMortality(true)}>
              <Skull className="h-4 w-4 mr-1" /> Record Mortality
            </Button>
          </div>

          {/* Mortality summary */}
          <div className="grid grid-cols-3 gap-3">
            <Card className="border-destructive/20">
              <CardContent className="p-3 text-center">
                <p className="text-lg font-bold text-destructive">{totalMortality}</p>
                <p className="text-xs text-muted-foreground">Total Deaths</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3 text-center">
                <p className="text-lg font-bold">{batchData.quantity}</p>
                <p className="text-xs text-muted-foreground">Initial Count</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3 text-center">
                <p className="text-lg font-bold text-primary">{batchData.current_quantity}</p>
                <p className="text-xs text-muted-foreground">Remaining</p>
              </CardContent>
            </Card>
          </div>

          {mortalityRecords.length === 0 ? (
            <Card className="rounded-[22px]">
              <CardContent className="py-8 text-center text-muted-foreground">
                <Skull className="h-8 w-8 mx-auto mb-2 opacity-30" />
                <p>No mortality recorded for this batch</p>
              </CardContent>
            </Card>
          ) : (
            <Card className="rounded-[22px] overflow-hidden">
              <CardContent className="px-3 sm:px-6 py-4 space-y-3">
                {/* Mobile Card List */}
                <div className="space-y-2.5 md:hidden">
                  {pagedMortality.map((m: any) => {
                    const photos: string[] = Array.isArray(m.photo_urls) && m.photo_urls.length > 0
                      ? m.photo_urls
                      : m.photo_url
                        ? [m.photo_url]
                        : [];
                    return (
                      <div key={m.id} className="rounded-2xl bg-muted/40 border border-border/70 p-3 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold">{m.reason}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {new Date(m.date).toLocaleDateString()} • {m.profiles?.name || "Unknown"}
                            </p>
                          </div>
                          <Badge variant="destructive" className="rounded-full text-xs">
                            -{m.quantity_dead}
                          </Badge>
                        </div>
                        {m.observation_notes && (
                          <p className="text-xs text-muted-foreground whitespace-pre-wrap break-words rounded-xl bg-background/60 border border-border/50 px-2.5 py-1.5">
                            {m.observation_notes}
                          </p>
                        )}
                        {photos.length > 0 && (
                          <div className="flex items-center gap-2 flex-wrap pt-0.5">
                            {photos.map((url, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setMortalityLightboxUrl(url)}
                                className="h-12 w-12 rounded-lg overflow-hidden border border-border bg-muted shrink-0"
                              >
                                <img src={url} alt={`Mortality evidence ${idx + 1}`} className="h-full w-full object-cover" />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead className="text-right">Quantity</TableHead>
                        <TableHead>Cause &amp; Notes</TableHead>
                        <TableHead>Photos</TableHead>
                        <TableHead>Recorded By</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pagedMortality.map((m: any) => {
                        const photos: string[] = Array.isArray(m.photo_urls) && m.photo_urls.length > 0
                          ? m.photo_urls
                          : m.photo_url
                            ? [m.photo_url]
                            : [];
                        return (
                          <TableRow key={m.id}>
                            <TableCell className="text-sm whitespace-nowrap">{new Date(m.date).toLocaleDateString()}</TableCell>
                            <TableCell className="text-right font-bold text-destructive">{m.quantity_dead}</TableCell>
                            <TableCell className="text-sm">
                              <div className="font-medium">{m.reason}</div>
                              {m.observation_notes ? (
                                <p className="text-xs text-muted-foreground mt-1 whitespace-pre-wrap break-words max-w-md">{m.observation_notes}</p>
                              ) : (
                                <p className="text-xs text-muted-foreground italic mt-1">No note</p>
                              )}
                            </TableCell>
                            <TableCell>
                              {photos.length > 0 ? (
                                <div className="flex items-center gap-1.5">
                                  {photos.slice(0, 3).map((url, idx) => (
                                    <button
                                      key={idx}
                                      type="button"
                                      onClick={() => setMortalityLightboxUrl(url)}
                                      className="h-10 w-10 rounded-lg overflow-hidden border border-border bg-muted hover:opacity-80 transition shrink-0"
                                      title="View photo"
                                    >
                                      <img src={url} alt={`Mortality evidence ${idx + 1}`} className="h-full w-full object-cover" />
                                    </button>
                                  ))}
                                  {photos.length > 3 && (
                                    <span className="text-xs text-muted-foreground">+{photos.length - 3}</span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
                                  <ImageIcon className="h-3.5 w-3.5 opacity-40" /> —
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground whitespace-nowrap">{m.profiles?.name || "Unknown"}</TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>

                <PaginationControls
                  currentPage={mortalityPage}
                  totalPages={mortalityTotalPages}
                  onPageChange={goToMortalityPage}
                  getPageNumbers={getMortalityPageNumbers}
                />
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ===== EXPENSES TAB ===== */}
        <TabsContent value="expenses" className="space-y-4">
          <div className="flex justify-between items-center gap-2 flex-wrap">
            <div>
              <h3 className="font-semibold text-base">Batch Expenses</h3>
              <p className="text-xs text-muted-foreground">{filteredExpenses.length} of {expenses.length} recorded expense(s)</p>
            </div>
            <div className="flex items-center gap-2">
              {expenses.length > 0 && (
                <Button size="sm" variant="outline" className="rounded-xl h-9 text-xs" onClick={handleExportExpensesCsv}>
                  <Download className="h-3.5 w-3.5 mr-1" /> CSV
                </Button>
              )}
              <Button size="sm" className="rounded-xl h-9" onClick={() => setShowAddExpense(true)}>
                <Plus className="h-4 w-4 mr-1" /> Add Expense
              </Button>
            </div>
          </div>

          {/* Expense summary */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="rounded-[22px] bg-muted/50 dark:bg-card border border-border p-3.5 text-center">
              <p className="text-base sm:text-lg font-bold">₦{purchaseCost.toLocaleString()}</p>
              <p className="text-[11px] text-muted-foreground">Purchase Cost</p>
            </div>
            <div className="rounded-[22px] bg-muted/50 dark:bg-card border border-border p-3.5 text-center">
              <p className="text-base sm:text-lg font-bold text-amber-600">₦{totalExpenses.toLocaleString()}</p>
              <p className="text-[11px] text-muted-foreground">Other Expenses</p>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-[22px] bg-muted/50 dark:bg-card border border-border p-3.5 text-center">
              <p className="text-base sm:text-lg font-bold text-primary">₦{totalInvestment.toLocaleString()}</p>
              <p className="text-[11px] text-muted-foreground">Total Investment</p>
            </div>
          </div>

          {/* Cost per bird */}
          {batchData.current_quantity > 0 && (
            <div className="rounded-2xl bg-primary/5 border border-primary/20 px-4 py-3 flex items-center justify-between">
              <span className="text-xs sm:text-sm text-muted-foreground">Cost per animal (alive)</span>
              <span className="font-bold text-primary text-sm sm:text-base">
                ₦{Math.round(totalInvestment / batchData.current_quantity).toLocaleString()}
              </span>
            </div>
          )}

          {isAdmin && partnerLink && <PartnerExpenseBreakdown expenses={expenses} />}

          {expenses.length > 0 && (
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={expenseSearch}
                  onChange={(e) => setExpenseSearch(e.target.value)}
                  placeholder="Search type, description, recorder..."
                  className="h-9 pl-8 rounded-xl text-xs"
                />
              </div>
              {expenseCategories.length > 1 && (
                <Select value={expenseCategoryFilter} onValueChange={setExpenseCategoryFilter}>
                  <SelectTrigger className="h-9 w-full sm:w-40 rounded-xl text-xs">
                    <SelectValue placeholder="Category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All categories</SelectItem>
                    {expenseCategories.map((cat) => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}

          {filteredExpenses.length === 0 ? (
            <Card className="rounded-[22px]">
              <CardContent className="py-10 text-center text-muted-foreground">
                <DollarSign className="h-8 w-8 mx-auto mb-2 opacity-30" />
                <p className="text-sm font-medium">
                  {expenses.length === 0 ? "No additional expenses recorded yet" : "No expenses match your filter"}
                </p>
                {expenses.length === 0 && (
                  <p className="text-xs mt-1">Record feed costs, medications, veterinary visits, etc.</p>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card className="rounded-[22px] overflow-hidden">
              <CardContent className="px-3 sm:px-6 py-4 space-y-3">
                {/* Mobile Card List */}
                <div className="space-y-2.5 md:hidden">
                  {pagedExpenses.map((e: any) => (
                    <div key={e.id} className="rounded-2xl bg-muted/40 border border-border/70 p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="outline" className="text-[11px] rounded-full">{e.expense_type}</Badge>
                        <span className="text-sm font-bold">₦{Number(e.amount).toLocaleString()}</span>
                      </div>
                      {e.description && (
                        <p className="text-xs text-muted-foreground whitespace-pre-wrap break-words rounded-xl bg-background/60 border border-border/50 px-2.5 py-1.5">
                          {e.description}
                        </p>
                      )}
                      <p className="text-[11px] text-muted-foreground">
                        {new Date(e.date).toLocaleDateString()}{e.profiles?.name ? ` • ${e.profiles.name}` : ""}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead>By</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pagedExpenses.map((e: any) => (
                        <TableRow key={e.id}>
                          <TableCell className="text-sm whitespace-nowrap">{new Date(e.date).toLocaleDateString()}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs">{e.expense_type}</Badge>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground max-w-[300px] whitespace-pre-wrap break-words">
                            {e.description || "—"}
                          </TableCell>
                          <TableCell className="text-right font-semibold whitespace-nowrap">₦{Number(e.amount).toLocaleString()}</TableCell>
                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{e.profiles?.name || "—"}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <PaginationControls
                  currentPage={expensePage}
                  totalPages={expenseTotalPages}
                  onPageChange={goToExpensePage}
                  getPageNumbers={getExpensePageNumbers}
                />
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ===== ACTIVITY TIMELINE TAB ===== */}
        <TabsContent value="timeline" className="space-y-3">
          <h3 className="font-semibold text-sm">Activity Timeline</h3>
          <p className="text-xs text-muted-foreground">Every care, mortality and expense entry on this batch — filter by type.</p>
          <ActivityTimeline careLogs={careLogs} mortalityRecords={mortalityRecords} expenses={expenses} availabilityEvents={availabilityEvents} />
        </TabsContent>

        {/* ===== AI TAB ===== */}
        <TabsContent value="ai" className="space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="font-semibold text-sm">AI Care Recommendations</h3>
            <Button size="sm" onClick={getAiSuggestions} disabled={loadingAi}>
              {loadingAi ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Sparkles className="h-4 w-4 mr-1" />}
              {loadingAi ? "Analyzing..." : "Get Suggestions"}
            </Button>
          </div>

          {!aiSuggestions && !loadingAi && (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                <Sparkles className="h-8 w-8 mx-auto mb-2 text-primary" />
                <p>Click "Get Suggestions" for AI-powered care recommendations</p>
                <p className="text-xs mt-1">Based on Nigerian livestock farming best practices</p>
              </CardContent>
            </Card>
          )}

          {aiSuggestions && (
            <div className="space-y-3">
              {aiSuggestions.general_tip && (
                <Card className="bg-primary/5 border-primary/20">
                  <CardContent className="p-3">
                    <p className="text-xs font-semibold text-primary mb-1">💡 Tip</p>
                    <p className="text-sm">{aiSuggestions.general_tip}</p>
                  </CardContent>
                </Card>
              )}
              {aiSuggestions.next_milestone && (
                <Card className="bg-accent/50 border-accent">
                  <CardContent className="p-3">
                    <p className="text-xs font-semibold text-accent-foreground mb-1">🎯 Next Milestone</p>
                    <p className="text-sm">{aiSuggestions.next_milestone}</p>
                  </CardContent>
                </Card>
              )}
              {aiSuggestions.recommendations?.map((rec: any, i: number) => (
                <Card key={i} className={rec.urgency === "critical" ? "border-destructive/50" : ""}>
                  <CardContent className="p-3">
                    <div className="flex items-start gap-2">
                      <Badge
                        variant={rec.urgency === "critical" ? "destructive" : rec.urgency === "recommended" ? "default" : "secondary"}
                        className="text-xs"
                      >
                        {rec.urgency}
                      </Badge>
                      <div className="flex-1">
                        <p className="font-medium text-sm">{rec.title}</p>
                        <p className="text-xs text-muted-foreground mt-1">{rec.description}</p>
                        {rec.product_name && <p className="text-xs mt-1">💊 {rec.product_name} {rec.dosage ? `• ${rec.dosage}` : ""}</p>}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ===== INFO TAB ===== */}
        <TabsContent value="info" className="space-y-3">
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><p className="text-muted-foreground text-xs">Species</p><p className="font-medium capitalize">{batchData.species}</p></div>
                <div><p className="text-muted-foreground text-xs">Type</p><p className="font-medium capitalize">{batchData.species_type?.replace(/_/g, " ") || "N/A"}</p></div>
                <div><p className="text-muted-foreground text-xs">Stage</p><p className="font-medium capitalize">{batchData.stage?.replace(/_/g, " ")}</p></div>
                <div><p className="text-muted-foreground text-xs">Age</p><p className="font-medium">{batchData.age_weeks} weeks</p></div>
                <div><p className="text-muted-foreground text-xs">Initial Quantity</p><p className="font-medium">{batchData.quantity}</p></div>
                <div><p className="text-muted-foreground text-xs">Current Quantity</p><p className="font-medium">{batchData.current_quantity}</p></div>
                <div><p className="text-muted-foreground text-xs">Cost per Unit</p><p className="font-medium">₦{batchData.cost_per_unit?.toLocaleString() || 0}</p></div>
                <div><p className="text-muted-foreground text-xs">Total Cost</p><p className="font-medium">₦{batchData.total_cost?.toLocaleString() || 0}</p></div>
                <div><p className="text-muted-foreground text-xs">Source</p><p className="font-medium">{batchData.source || "N/A"}</p></div>
                <div><p className="text-muted-foreground text-xs">Date Acquired</p><p className="font-medium">{new Date(batchData.date_acquired).toLocaleDateString()}</p></div>
              </div>
              {batchData.notes && (
                <div><p className="text-muted-foreground text-xs">Notes</p><p className="text-sm">{batchData.notes}</p></div>
              )}
              {!managerMode && (
                <div className="flex gap-2 pt-2">
                  <Button size="sm" variant="outline" onClick={() => updateBatch({ age_weeks: (batchData.age_weeks || 0) + 1 })}>
                    <Clock className="h-3 w-3 mr-1" /> +1 Week Age
                  </Button>
                  <Button size="sm" variant={batchData.is_active ? "destructive" : "default"} onClick={() => updateBatch({ is_active: !batchData.is_active })}>
                    {batchData.is_active ? "Deactivate" : "Reactivate"}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add Care Log Dialog */}
      <AddCareLogDialog
        open={showAddCare}
        onOpenChange={setShowAddCare}
        batchId={batch.id}
        branchId={batch.branch_id}
        batchQuantity={batchData.current_quantity}
        onSuccess={fetchCareLogs}
      />

      {/* Add Expense Dialog */}
      <Dialog open={showAddExpense} onOpenChange={setShowAddExpense}>
        <DialogContent className="max-w-md p-0 gap-0 rounded-[24px] overflow-hidden">
          <DialogHeader className="px-5 py-4 border-b bg-muted/30">
            <DialogTitle className="flex items-center gap-2 text-base font-semibold">
              <DollarSign className="h-4 w-4 text-primary" /> Record Batch Expense
            </DialogTitle>
          </DialogHeader>
          <div className="p-5 space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Expense Type *</Label>
              <div className="grid grid-cols-4 gap-1.5">
                {["Feed", "Medication", "Vaccination", "Veterinary", "Housing", "Labor", "Transport", "Other"].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setExpenseType(t)}
                    className={`h-8 rounded-xl border text-[11px] font-medium transition ${
                      expenseType === t
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-muted/40 text-foreground hover:bg-muted/70"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Amount (₦) *</Label>
                <Input className="rounded-xl h-10" type="number" value={expenseAmount} onChange={(e) => setExpenseAmount(e.target.value)} placeholder="e.g. 5000" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Date *</Label>
                <Input className="rounded-xl h-10" type="date" value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Description (optional)</Label>
              <Textarea className="rounded-xl min-h-[72px]" value={expenseDescription} onChange={(e) => setExpenseDescription(e.target.value)} placeholder="Details about this expense..." />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" className="rounded-xl" onClick={() => setShowAddExpense(false)}>Cancel</Button>
              <Button onClick={handleAddExpense} disabled={addingExpense || !expenseType || !expenseAmount} className="rounded-xl px-5">
                {addingExpense ? "Recording..." : "Record Expense"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Mortality Dialog */}
      <Dialog open={showAddMortality} onOpenChange={setShowAddMortality}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Skull className="h-5 w-5" /> Record Mortality
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Card className="bg-muted/50">
              <CardContent className="p-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Current batch count</span>
                  <span className="font-bold">{batchData.current_quantity}</span>
                </div>
              </CardContent>
            </Card>
            <div>
              <Label>Number of Deaths <span className="text-destructive">*</span></Label>
              <Input
                type="number"
                min="1"
                max={batchData.current_quantity}
                value={mortalityQuantity}
                onChange={(e) => setMortalityQuantity(e.target.value)}
                placeholder="e.g. 2"
              />
            </div>
            <div>
              <Label>Reason for Death <span className="text-destructive">*</span></Label>
              <Select value={mortalityReason} onValueChange={setMortalityReason}>
                <SelectTrigger><SelectValue placeholder="Select reason (required)" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Disease">Disease</SelectItem>
                  <SelectItem value="Heat Stress">Heat Stress</SelectItem>
                  <SelectItem value="Cold Stress">Cold Stress</SelectItem>
                  <SelectItem value="Predator Attack">Predator Attack</SelectItem>
                  <SelectItem value="Suffocation">Suffocation/Stampede</SelectItem>
                  <SelectItem value="Poisoning">Poisoning</SelectItem>
                  <SelectItem value="Dehydration">Dehydration</SelectItem>
                  <SelectItem value="Injury">Injury</SelectItem>
                  <SelectItem value="Old Age">Old Age</SelectItem>
                  <SelectItem value="Unknown">Unknown</SelectItem>
                  <SelectItem value="Other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Date</Label>
              <Input type="date" value={mortalityDate} onChange={(e) => setMortalityDate(e.target.value)} />
            </div>
            <div>
              <Label>What happened &amp; your observations <span className="text-destructive">*</span></Label>
              <Textarea
                value={mortalityNotes}
                onChange={(e) => setMortalityNotes(e.target.value)}
                placeholder="Describe what happened, symptoms seen (e.g. swelling, diarrhoea, gasping), when it was noticed, feed/water condition, other birds affected..."
                rows={4}
              />
              <p className={`text-xs mt-1 ${mortalityNotes.trim().length < 20 ? "text-destructive" : "text-muted-foreground"}`}>
                {mortalityNotes.trim().length}/20 characters minimum — a detailed note is required.
              </p>
            </div>
            <MortalityPhotoPicker value={mortalityPhotos} onChange={setMortalityPhotos} idSuffix="batch" />
            <Button
              onClick={handleAddMortality}
              disabled={addingMortality || !mortalityQuantity || !mortalityReason || mortalityNotes.trim().length < 20 || mortalityPhotos.length === 0}
              variant="destructive"
              className="w-full"
            >
              {addingMortality ? "Recording..." : "Record Mortality"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {/* Mortality Photo Lightbox */}
      <Dialog open={Boolean(mortalityLightboxUrl)} onOpenChange={() => setMortalityLightboxUrl(null)}>
        <DialogContent className="max-w-3xl p-2">
          <DialogHeader className="sr-only"><DialogTitle>Mortality Evidence Photo</DialogTitle></DialogHeader>
          {mortalityLightboxUrl && (
            <img src={mortalityLightboxUrl} alt="Mortality evidence full size" className="w-full max-h-[80dvh] object-contain rounded-lg" />
          )}
        </DialogContent>
      </Dialog>

      {/* Mobile Floating Quick-Record Action Button */}
      <div className="sm:hidden fixed bottom-20 right-4 z-40 flex flex-col items-end gap-2">
        {fabOpen && (
          <div className="flex flex-col items-end gap-2 mb-1 animate-in fade-in slide-in-from-bottom-2">
            {isLayerChicken && (
              <Button
                size="sm"
                className="rounded-full shadow-lg gap-1.5"
                onClick={() => { setFabOpen(false); navigateDetailTab("eggs"); }}
              >
                <Egg className="h-3.5 w-3.5" /> Record Eggs
              </Button>
            )}
            <Button
              size="sm"
              variant="destructive"
              className="rounded-full shadow-lg gap-1.5"
              onClick={() => { setFabOpen(false); setShowAddMortality(true); }}
            >
              <Skull className="h-3.5 w-3.5" /> Record Mortality
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="rounded-full shadow-lg gap-1.5 border"
              onClick={() => { setFabOpen(false); setShowAddExpense(true); }}
            >
              <DollarSign className="h-3.5 w-3.5" /> Add Expense
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="rounded-full shadow-lg gap-1.5 border"
              onClick={() => { setFabOpen(false); setShowAddCare(true); }}
            >
              <ClipboardList className="h-3.5 w-3.5" /> Log Care
            </Button>
          </div>
        )}
        <Button
          size="icon"
          className="h-12 w-12 rounded-full shadow-xl"
          onClick={() => setFabOpen((v) => !v)}
          aria-label="Quick record actions"
        >
          {fabOpen ? <X className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
        </Button>
      </div>
    </div>
  );
};

export default BatchDetailView;
