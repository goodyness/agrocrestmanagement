import { User } from "@supabase/supabase-js";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { LogOut, Sprout, BarChart3, UserCircle, AlertCircle, Home, Layers, Egg, Users, Sparkles, X, ArrowRight, DollarSign, Package, Syringe, Brush, Wrench, Scale, Boxes, Handshake, Truck, ClipboardCheck, UsersRound } from "lucide-react";
import PartnersTab from "./admin/PartnersTab";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { useNavigate } from "react-router-dom";
import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar";
import AdminSidebar, { AdminTabKey } from "./admin/AdminSidebar";
import OverviewTab from "./admin/OverviewTab";
import LivestockTab from "./admin/LivestockTab";
import LivestockIntakeTab from "./admin/livestock/LivestockIntakeTab";
import FeedTab from "./admin/FeedTab";
import ProductionTab from "./admin/ProductionTab";
import SalesTab from "./admin/SalesTab";
import ExpensesTab from "./admin/ExpensesTab";
import ActivityTab from "./admin/ActivityTab";
import ReportsTab from "./admin/ReportsTab";
import UsersTab from "./admin/UsersTab";
import CostPerBirdAnalytics from "./admin/CostPerBirdAnalytics";
import VaccinationTab from "./admin/VaccinationTab";
import CleaningManagementTab from "./admin/CleaningManagementTab";
import BalancingTab from "./admin/BalancingTab";
import { HealthDashboard } from "./admin/HealthDashboard";
import { NotesTab } from "./admin/NotesTab";
import { BranchSelector } from "./BranchSelector";
import { useBranch } from "@/contexts/BranchContext";
import { WorkerBranchAssignment } from "./admin/WorkerBranchAssignment";
import BranchManagementTab from "./admin/BranchManagementTab";
import SuppliersTab from "./admin/SuppliersTab";
import CustomersTab from "./admin/CustomersTab";
import WorkerReviewsTab from "./admin/WorkerReviewsTab";
import FinanceTab from "./admin/FinanceTab";
import WorkerSalaryTab from "./admin/WorkerSalaryTab";
import FarmClinicTab from "./admin/FarmClinicTab";
import AiFarmAdvisorTab from "./admin/AiFarmAdvisorTab";
import EggGradingTab from "./admin/EggGradingTab";
import ProductionForecast from "./admin/ProductionForecast";
import ProfitabilityHeatmap from "./admin/ProfitabilityHeatmap";
import CustomerOrdersSection from "./admin/CustomerOrdersSection";
import WeeklyReportButton from "./admin/WeeklyReportButton";
import ExpectedStockTab from "./admin/ExpectedStockTab";
import ExpectedProfitTab from "./admin/ExpectedProfitTab";
import InventoryPlusTab from "./admin/InventoryPlusTab";
import OperationsTab from "./admin/OperationsTab";
import CrackedEggsTab from "./admin/CrackedEggsTab";
import PartnerWithdrawalsTab from "./admin/PartnerWithdrawalsTab";
import PartnerComplaintsTab from "./admin/PartnerComplaintsTab";
import BatchComparisonTab from "./admin/BatchComparisonTab";
import MortalityCauseAnalytics from "./admin/MortalityCauseAnalytics";
import FeedRecipesTab from "./admin/FeedRecipesTab";
import ProductionCalendarTab from "./admin/ProductionCalendarTab";
import MarketTab from "./admin/MarketTab";
import FarmManagersTab from "./admin/FarmManagersTab";

interface AdminDashboardProps {
  user: User | null;
}

const TAB_TITLES: Record<AdminTabKey, string> = {
  market: "Market",
  overview: "Dashboard", activity: "Activity",
  intake: "Livestock Intake", livestock: "Livestock", vaccination: "Vaccination", clinic: "Farm Clinic", health: "Health",
  production: "Production", "egg-grading": "Egg Grading", "cracked-eggs": "Cracked Eggs",
  feed: "Feed", "inventory-plus": "Inventory+", "expected-stock": "Expected Stock",
  sales: "Sales", expenses: "Expenses", finance: "Finance", "expected-profit": "Expected Profit", salary: "Salary",
  users: "Users", "farm-managers": "Farm Managers", partners: "Partners", withdrawals: "Withdrawals", complaints: "Complaints", reviews: "Reviews", suppliers: "Suppliers", customers: "Customers",
  cleaning: "Cleaning", operations: "Operations", balancing: "Balancing",
  reports: "Reports", notes: "Notes", "ai-advisor": "AI Advisor", analytics: "Cost Analytics", "batch-compare": "Batch Comparison", "mortality-analytics": "Mortality Cause Analytics", "feed-recipes": "Feed Recipes",
  branches: "Branches",
  "production-calendar": "Production Calendar",
};

const AdminDashboard = ({ user }: AdminDashboardProps) => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<AdminTabKey>("overview");
  const [operationsMenuOpen, setOperationsMenuOpen] = useState(false);
  const [peopleMenuOpen, setPeopleMenuOpen] = useState(false);
  const { currentBranchId, currentBranch, branches, setCurrentBranchId } = useBranch();

  const switchToAbeokuta = () => {
    const abeokuta = branches.find(b => b.name === "Abeokuta" || b.name.includes("Abeokuta"));
    if (abeokuta) {
      setCurrentBranchId(abeokuta.id);
      toast.success("Switched to Abeokuta branch");
    } else {
      toast.error("Abeokuta branch not found");
    }
  };

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) toast.error("Error signing out");
  };

  const renderTab = () => {
    switch (activeTab) {
      case "market": return <MarketTab />;
      case "overview": return <OverviewTab />;
      case "activity": return <ActivityTab />;
      case "intake": return <LivestockIntakeTab />;
      case "livestock": return <LivestockTab />;
      case "vaccination": return <VaccinationTab />;
      case "clinic": return <FarmClinicTab />;
      case "health": return <HealthDashboard />;
      case "production": return <><ProductionTab /><ProductionForecast /></>;
      case "production-calendar": return <ProductionCalendarTab />;
      case "egg-grading": return <EggGradingTab />;
      case "cracked-eggs": return <CrackedEggsTab />;
      case "feed": return <FeedTab />;
      case "inventory-plus": return <InventoryPlusTab />;
      case "expected-stock": return <ExpectedStockTab />;
      case "sales": return <SalesTab />;
      case "expenses": return <ExpensesTab />;
      case "finance": return <><FinanceTab /><ProfitabilityHeatmap /></>;
      case "expected-profit": return <ExpectedProfitTab />;
      case "salary": return <WorkerSalaryTab />;
      case "users": return <><UsersTab /><WorkerBranchAssignment /></>;
      case "partners": return <PartnersTab />;
      case "farm-managers": return <FarmManagersTab />;
      case "withdrawals": return <PartnerWithdrawalsTab />;
      case "complaints": return <PartnerComplaintsTab />;
      case "reviews": return <WorkerReviewsTab />;
      case "suppliers": return <SuppliersTab />;
      case "customers": return <><CustomersTab /><CustomerOrdersSection /></>;
      case "cleaning": return <CleaningManagementTab />;
      case "operations": return <OperationsTab />;
      case "balancing": return <BalancingTab />;
      case "reports": return <><ReportsTab /><WeeklyReportButton /></>;
      case "notes": return <NotesTab />;
      case "ai-advisor": return <AiFarmAdvisorTab />;
      case "analytics": return <CostPerBirdAnalytics />;
      case "batch-compare": return <BatchComparisonTab />;
      case "mortality-analytics": return <MortalityCauseAnalytics />;
      case "feed-recipes": return <FeedRecipesTab />;
      case "branches": return <BranchManagementTab />;
      default: return null;
    }
  };

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-gradient-to-br from-background via-background to-muted/20">
        <AdminSidebar activeTab={activeTab} onChange={setActiveTab} />

        <SidebarInset className="flex-1 min-w-0">
          <header className="border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 sticky top-0 z-20">
            <div className="px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <SidebarTrigger className="shrink-0" />
                <div className="h-9 w-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-xs shrink-0">
                  <Sprout className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-sm sm:text-base font-semibold text-foreground truncate leading-tight">
                    {TAB_TITLES[activeTab]}
                  </h1>
                  <p className="text-[11px] text-muted-foreground truncate leading-tight">
                    {currentBranch?.name || "All Branches"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <div className="max-w-[130px] sm:max-w-none">
                  <BranchSelector />
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-full sm:w-auto sm:px-2.5 sm:rounded-lg"
                  onClick={() => navigate("/farm-summary")}
                  title="Farm Summary"
                  aria-label="Farm Summary"
                >
                  <BarChart3 className="h-4 w-4 sm:mr-1" />
                  <span className="hidden md:inline text-xs">Summary</span>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-full sm:w-auto sm:px-2.5 sm:rounded-lg"
                  onClick={() => navigate("/profile")}
                  title="Profile"
                  aria-label="Profile"
                >
                  <UserCircle className="h-4 w-4 sm:mr-1" />
                  <span className="hidden md:inline text-xs">Profile</span>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-full sm:w-auto sm:px-2.5 sm:rounded-lg sm:border sm:border-border"
                  onClick={handleSignOut}
                  title="Sign Out"
                  aria-label="Sign Out"
                >
                  <LogOut className="h-4 w-4 sm:mr-1" />
                  <span className="hidden md:inline text-xs">Sign Out</span>
                </Button>
              </div>
            </div>
          </header>

          <main className="px-3 sm:px-6 py-4 sm:py-6 pb-24 md:pb-6 space-y-4 sm:space-y-6">
            {!currentBranchId && (
              <Card className="bg-primary/5 border-primary/20">
                <CardContent className="p-3 sm:p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-5 w-5 text-primary" />
                    <p className="text-sm font-medium">Switch to Abeokuta branch?</p>
                  </div>
                  <Button size="sm" onClick={switchToAbeokuta}>Yes, Switch to Abeokuta</Button>
                </CardContent>
              </Card>
            )}

            <div className="space-y-4 sm:space-y-6">
              {renderTab()}
            </div>
          </main>
        </SidebarInset>
      </div>

      {/* Mobile Operations Quick Menu */}
      {operationsMenuOpen && (
        <div className="fixed inset-0 z-50 flex justify-end md:hidden">
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setOperationsMenuOpen(false)} />
          <div className="relative w-full max-w-xs bg-background h-full shadow-2xl p-5 flex flex-col justify-between z-10 overflow-y-auto">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-primary text-primary-foreground rounded-xl">
                    <Egg className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-bold uppercase tracking-wide">Operations Menu</h3>
                </div>
                <button type="button" onClick={() => setOperationsMenuOpen(false)} className="p-1 text-muted-foreground hover:text-foreground">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-2">
                {[
                  { tab: "production" as AdminTabKey, label: "Production & Forecast", desc: "Egg logs & daily output", icon: Egg },
                  { tab: "sales" as AdminTabKey, label: "Sales Records", desc: "Produce sales & customer invoices", icon: DollarSign },
                  { tab: "feed" as AdminTabKey, label: "Feed & Inventory", desc: "Feed usage & stock tracking", icon: Package },
                  { tab: "vaccination" as AdminTabKey, label: "Vaccination & Care", desc: "Schedules, boosters & clinic", icon: Syringe },
                  { tab: "expected-stock" as AdminTabKey, label: "Expected Egg Stock", desc: "Live baseline & reconciliation", icon: Boxes },
                  { tab: "operations" as AdminTabKey, label: "Daily Operations", desc: "Tasks & farm operations", icon: Wrench },
                  { tab: "cleaning" as AdminTabKey, label: "Cleaning & Biosecurity", desc: "Pen sanitation schedules", icon: Brush },
                  { tab: "balancing" as AdminTabKey, label: "Stock Balancing", desc: "End-of-day egg & stock balance", icon: Scale },
                ].map((item) => (
                  <button
                    key={item.tab}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.tab);
                      setOperationsMenuOpen(false);
                    }}
                    className={`w-full p-3 rounded-xl border text-left transition flex items-center justify-between ${
                      activeTab === item.tab ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-muted flex items-center justify-center shrink-0 text-primary">
                        <item.icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{item.label}</p>
                        <p className="text-[11px] text-muted-foreground truncate">{item.desc}</p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-muted-foreground shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile People Quick Menu */}
      {peopleMenuOpen && (
        <div className="fixed inset-0 z-50 flex justify-end md:hidden">
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setPeopleMenuOpen(false)} />
          <div className="relative w-full max-w-xs bg-background h-full shadow-2xl p-5 flex flex-col justify-between z-10 overflow-y-auto">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-primary text-primary-foreground rounded-xl">
                    <Users className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-bold uppercase tracking-wide">People Directory</h3>
                </div>
                <button type="button" onClick={() => setPeopleMenuOpen(false)} className="p-1 text-muted-foreground hover:text-foreground">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-2">
                {[
                  { tab: "users" as AdminTabKey, label: "Staff & Users", desc: "Roles & branch assignments", icon: UsersRound },
                  { tab: "farm-managers" as AdminTabKey, label: "Farm Managers", desc: "Manager access, batches & reports", icon: ClipboardCheck },
                  { tab: "partners" as AdminTabKey, label: "Partners", desc: "Batch investors & profit share", icon: Handshake },
                  { tab: "customers" as AdminTabKey, label: "Customers & Orders", desc: "Customer ledger & orders", icon: Users },
                  { tab: "suppliers" as AdminTabKey, label: "Suppliers", desc: "Feed, chick & vet suppliers", icon: Truck },
                ].map((item) => (
                  <button
                    key={item.tab}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.tab);
                      setPeopleMenuOpen(false);
                    }}
                    className={`w-full p-3 rounded-xl border text-left transition flex items-center justify-between ${
                      activeTab === item.tab ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-muted flex items-center justify-center shrink-0 text-primary">
                        <item.icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{item.label}</p>
                        <p className="text-[11px] text-muted-foreground truncate">{item.desc}</p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-muted-foreground shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fixed Bottom Navigation for Mobile (< md) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-background/95 backdrop-blur-md border-t border-border px-2 py-1.5 flex items-center justify-around shadow-[0_-4px_16px_rgba(0,0,0,0.06)]"
      >
        <button
          type="button"
          onClick={() => setActiveTab("overview")}
          className={`flex flex-col items-center gap-0.5 py-1 px-2.5 rounded-xl transition ${
            activeTab === "overview" ? "text-primary font-semibold" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[10px]">Home</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("intake")}
          className={`flex flex-col items-center gap-0.5 py-1 px-2.5 rounded-xl transition ${
            activeTab === "intake" ? "text-primary font-semibold" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Layers className="w-5 h-5" />
          <span className="text-[10px]">Batches</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setPeopleMenuOpen(false);
            setOperationsMenuOpen(true);
          }}
          className="flex flex-col items-center gap-0.5 py-0.5 px-2.5 rounded-xl transition text-primary"
        >
          <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-sm">
            <Egg className="w-4 h-4" />
          </div>
          <span className="text-[10px] font-medium">Operations</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setOperationsMenuOpen(false);
            setPeopleMenuOpen(true);
          }}
          className={`flex flex-col items-center gap-0.5 py-1 px-2.5 rounded-xl transition ${
            ["users", "farm-managers", "partners", "customers", "suppliers"].includes(activeTab)
              ? "text-primary font-semibold"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Users className="w-5 h-5" />
          <span className="text-[10px]">People</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("ai-advisor")}
          className={`flex flex-col items-center gap-0.5 py-1 px-2.5 rounded-xl transition ${
            activeTab === "ai-advisor" ? "text-primary font-semibold" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Sparkles className="w-5 h-5" />
          <span className="text-[10px]">AI Advisor</span>
        </button>
      </nav>
    </SidebarProvider>
  );
};

export default AdminDashboard;
