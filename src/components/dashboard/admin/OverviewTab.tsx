import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Sprout, TrendingUp, AlertCircle, DollarSign, Package, ChevronDown, ChevronUp, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildDailyFarmPulseWhatsAppText, buildWhatsAppUrl } from "@/lib/whatsappShare";
import FeedAnalyticsWidget from "./FeedAnalyticsWidget";
import AnomalyAlertsWidget from "./AnomalyAlertsWidget";
import BatchMilestoneAlerts from "./BatchMilestoneAlerts";
import LivestockInvestmentWidget from "./LivestockInvestmentWidget";
import AllBranchesSummary from "./AllBranchesSummary";
import WeatherWidget from "./WeatherWidget";
import HenDayProductionRate from "./HenDayProductionRate";
import BreakEvenCalculator from "./BreakEvenCalculator";
import SeasonalTrendAnalysis from "./SeasonalTrendAnalysis";
import InventoryExpiryTracker from "./InventoryExpiryTracker";
import InvoiceGenerator from "./InvoiceGenerator";
import VetVisitLog from "./VetVisitLog";
import AdminAnalyticsCharts from "./AdminAnalyticsCharts";
import { useBranch } from "@/contexts/BranchContext";
import { Separator } from "@/components/ui/separator";

const OverviewTab = () => {
  const { currentBranchId } = useBranch();
  const [branchLocation, setBranchLocation] = useState<string | null>(null);
  const [showAdvancedAnalytics, setShowAdvancedAnalytics] = useState(true);
  const [showToolsSection, setShowToolsSection] = useState(true);
  const [stats, setStats] = useState({
    totalLivestock: 0,
    todayProduction: 0,
    todayMortality: 0,
    todaySales: 0,
    todayExpenses: 0,
    profit: 0,
    weekSales: 0,
    weekExpenses: 0,
    weekProfit: 0,
  });

  useEffect(() => {
    fetchStats();
    fetchBranchLocation();
  }, [currentBranchId]);

  const fetchBranchLocation = async () => {
    if (!currentBranchId) {
      setBranchLocation(null);
      return;
    }
    const { data } = await supabase
      .from("branches")
      .select("location, name")
      .eq("id", currentBranchId)
      .maybeSingle();
    setBranchLocation(data?.location || data?.name || null);
  };

  const fetchStats = async () => {
    const today = new Date().toISOString().split('T')[0];
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    // Total livestock
    let livestockQuery = supabase.from("livestock_census").select("updated_count");
    if (currentBranchId) livestockQuery = livestockQuery.eq("branch_id", currentBranchId);
    const { data: livestock } = await livestockQuery;
    const totalLivestock = livestock?.reduce((acc, curr) => acc + curr.updated_count, 0) || 0;

    // Today's production
    let productionQuery = supabase.from("daily_production").select("crates").eq("date", today);
    if (currentBranchId) productionQuery = productionQuery.eq("branch_id", currentBranchId);
    const { data: production } = await productionQuery;
    const todayProduction = production?.reduce((acc, curr) => acc + curr.crates, 0) || 0;

    // Today's mortality
    let mortalityQuery = supabase.from("mortality_records").select("quantity_dead").eq("date", today);
    if (currentBranchId) mortalityQuery = mortalityQuery.eq("branch_id", currentBranchId);
    const { data: mortality } = await mortalityQuery;
    const todayMortality = mortality?.reduce((acc, curr) => acc + curr.quantity_dead, 0) || 0;

    // Today's sales
    let todaySalesQuery = supabase.from("sales_records").select("total_amount").eq("date", today);
    if (currentBranchId) todaySalesQuery = todaySalesQuery.eq("branch_id", currentBranchId);
    const { data: todaySalesData } = await todaySalesQuery;
    const todaySales = todaySalesData?.reduce((acc, curr) => acc + Number(curr.total_amount), 0) || 0;

    // Today's expenses
    let todayExpensesQuery = supabase.from("miscellaneous_expenses").select("amount").eq("date", today);
    if (currentBranchId) todayExpensesQuery = todayExpensesQuery.eq("branch_id", currentBranchId);
    const { data: todayExpensesData } = await todayExpensesQuery;
    const todayExpenses = todayExpensesData?.reduce((acc, curr) => acc + Number(curr.amount), 0) || 0;

    // Week's sales
    let weekSalesQuery = supabase.from("sales_records").select("total_amount").gte("date", weekAgo);
    if (currentBranchId) weekSalesQuery = weekSalesQuery.eq("branch_id", currentBranchId);
    const { data: weekSalesData } = await weekSalesQuery;
    const weekSales = weekSalesData?.reduce((acc, curr) => acc + Number(curr.total_amount), 0) || 0;

    // Week's expenses
    let weekExpensesQuery = supabase.from("miscellaneous_expenses").select("amount").gte("date", weekAgo);
    if (currentBranchId) weekExpensesQuery = weekExpensesQuery.eq("branch_id", currentBranchId);
    const { data: weekExpensesData } = await weekExpensesQuery;
    const weekExpenses = weekExpensesData?.reduce((acc, curr) => acc + Number(curr.amount), 0) || 0;

    setStats({
      totalLivestock,
      todayProduction,
      todayMortality,
      todaySales,
      todayExpenses,
      profit: todaySales - todayExpenses,
      weekSales,
      weekExpenses,
      weekProfit: weekSales - weekExpenses,
    });
  };

  return (
    <div className="space-y-6">
      {/* All Branches Summary - shown when no specific branch is selected */}
      {!currentBranchId && (
        <>
          <AllBranchesSummary />
          <Separator className="my-6" />
        </>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-primary">
            {currentBranchId ? "Branch Overview" : "Farm Overview"}
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground">
            {currentBranchId ? "Live metrics for the selected branch." : "Key farm metrics and performance indicators."}
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          className="rounded-full h-8 text-xs border-emerald-500/40 text-emerald-700 dark:text-emerald-400"
          onClick={() => {
            const msg = buildDailyFarmPulseWhatsAppText({
              scopeLabel: branchLocation || "All Branches",
              totalLivestock: stats.totalLivestock,
              todayProduction: stats.todayProduction,
              todayMortality: stats.todayMortality,
              todaySales: stats.todaySales,
              todayExpenses: stats.todayExpenses,
              weekProfit: stats.weekProfit,
            });
            window.open(buildWhatsAppUrl(msg), "_blank", "noopener,noreferrer");
          }}
        >
          <MessageCircle className="h-3.5 w-3.5 mr-1.5" /> Share Daily Pulse
        </Button>
      </div>

      {/* 2x2 Mobile / 4-Col Desktop KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-[22px] bg-muted/50 dark:bg-card border border-border p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Total Livestock</span>
            <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <Sprout className="h-4 w-4" />
            </div>
          </div>
          <p className="text-lg sm:text-2xl font-bold tracking-tight">{stats.totalLivestock.toLocaleString()}</p>
          <p className="text-[11px] text-muted-foreground">Current census count</p>
        </div>

        <div className="rounded-[22px] bg-muted/50 dark:bg-card border border-border p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Today&apos;s Eggs</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="text-lg sm:text-2xl font-bold tracking-tight">{stats.todayProduction.toLocaleString()}</p>
          <p className="text-[11px] text-muted-foreground">Crates collected today</p>
        </div>

        <div className="rounded-[22px] bg-muted/50 dark:bg-card border border-border p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Today&apos;s Mortality</span>
            <div className="w-8 h-8 rounded-xl bg-destructive/10 text-destructive flex items-center justify-center">
              <AlertCircle className="h-4 w-4" />
            </div>
          </div>
          <p className="text-lg sm:text-2xl font-bold tracking-tight text-destructive">{stats.todayMortality}</p>
          <p className="text-[11px] text-muted-foreground">Birds / animals lost</p>
        </div>

        <div className="rounded-[22px] bg-muted/50 dark:bg-card border border-border p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Today&apos;s Sales</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Package className="h-4 w-4" />
            </div>
          </div>
          <p className="text-lg sm:text-2xl font-bold tracking-tight">₦{stats.todaySales.toLocaleString()}</p>
          <p className="text-[11px] text-muted-foreground">Revenue today</p>
        </div>
      </div>

      {/* Profit & Weekly Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-[22px] bg-muted/50 dark:bg-card border border-border p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Today&apos;s Profit</span>
            <DollarSign className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className={`text-xl sm:text-2xl font-bold ${stats.profit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>
            ₦{stats.profit.toLocaleString()}
          </p>
          <p className="text-[11px] text-muted-foreground">
            Sales ₦{stats.todaySales.toLocaleString()} • Expenses ₦{stats.todayExpenses.toLocaleString()}
          </p>
        </div>

        <div className="rounded-[22px] bg-muted/50 dark:bg-card border border-border p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">This Week&apos;s Sales</span>
            <DollarSign className="h-4 w-4 text-primary" />
          </div>
          <p className="text-xl sm:text-2xl font-bold">₦{stats.weekSales.toLocaleString()}</p>
          <p className="text-[11px] text-muted-foreground">Last 7 days revenue</p>
        </div>

        <div className="rounded-[22px] bg-muted/50 dark:bg-card border border-border p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">This Week&apos;s Profit</span>
            <DollarSign className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className={`text-xl sm:text-2xl font-bold ${stats.weekProfit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>
            ₦{stats.weekProfit.toLocaleString()}
          </p>
          <p className="text-[11px] text-muted-foreground">
            Sales ₦{stats.weekSales.toLocaleString()} • Expenses ₦{stats.weekExpenses.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Alerts & Key Widgets */}
      <AnomalyAlertsWidget />
      <LivestockInvestmentWidget />
      <BatchMilestoneAlerts />
      <WeatherWidget branchLocation={branchLocation} />

      {/* Collapsible Production & Financial Tools */}
      <div className="rounded-[22px] border border-border bg-card overflow-hidden">
        <button
          type="button"
          onClick={() => setShowToolsSection((v) => !v)}
          className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-muted/40 transition"
        >
          <div>
            <h3 className="text-sm font-semibold">Production, Health &amp; Operations Tools</h3>
            <p className="text-xs text-muted-foreground">Hen-day rate, break-even, trends, expiry, vet log &amp; invoices</p>
          </div>
          {showToolsSection ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
        </button>
        {showToolsSection && (
          <div className="p-4 pt-1 space-y-5 border-t border-border/60">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <HenDayProductionRate />
              <BreakEvenCalculator />
            </div>
            <SeasonalTrendAnalysis />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <InventoryExpiryTracker />
              <VetVisitLog />
            </div>
            <InvoiceGenerator />
          </div>
        )}
      </div>

      {/* Collapsible Feed & Advanced Analytics */}
      <div className="rounded-[22px] border border-border bg-card overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAdvancedAnalytics((v) => !v)}
          className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-muted/40 transition"
        >
          <div>
            <h3 className="text-sm font-semibold">Feed &amp; Advanced Analytics</h3>
            <p className="text-xs text-muted-foreground">Feed efficiency &amp; multi-chart farm performance</p>
          </div>
          {showAdvancedAnalytics ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
        </button>
        {showAdvancedAnalytics && (
          <div className="p-4 pt-2 space-y-6 border-t border-border/60">
            <FeedAnalyticsWidget />
            <AdminAnalyticsCharts />
          </div>
        )}
      </div>
    </div>
  );
};

export default OverviewTab;
