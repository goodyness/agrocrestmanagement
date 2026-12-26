import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertTriangle, LogOut, Menu, RefreshCw, Sprout } from 'lucide-react';
import { format } from 'date-fns';
import type { ManagerExpense, ManagerMortality, ManagerProduction, ManagerSale } from '@/lib/managerMetrics';
import { daysRemainingForReport, formatReportMonth, requiredReportMonth } from '@/lib/managerMonthlyReport';
import ManagerNavigation, { managerPages, managerRewardsPage } from './manager/ManagerNavigation';
import ManagerNotes from './manager/ManagerNotes';
import MonthlyReportForm from './manager/MonthlyReportForm';
import ManagerReportsPage, { type ManagerReportRow } from './manager/ManagerReportsPage';
import LoyaltyScannerPanel from './loyalty/LoyaltyScannerPanel';
import ManagerEggCalculatorPage from './manager/ManagerEggCalculatorPage';
import ManagerMyBatchPage from './manager/ManagerMyBatchPage';
import ThemeToggle from '@/components/ThemeToggle';
import ErrorBoundary from '@/components/ErrorBoundary';
import {
  ManagerExpensesPage,
  ManagerMortalityPage,
  ManagerOverviewPage,
  ManagerProductionPage,
  ManagerSalesPage,
} from './manager/ManagerRecordPages';

async function fetchAll<T>(read: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await read(offset, offset + 999); if (error) throw new Error(error.message);
    const rows = data as T[]; out.push(...rows); if (rows.length < 1000) return out;
  }
}

export default function FarmManagerDashboard({ user }: { user: User | null }) {
  const [navOpen, setNavOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const loyaltyAccess = useQuery({
    queryKey: ['manager-loyalty-access', user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const [{ data: canRec }, { data: canRed }] = await Promise.all([
        supabase.rpc('loyalty_has_permission', { _redeem: false }),
        supabase.rpc('loyalty_has_permission', { _redeem: true }),
      ]);
      return Boolean(canRec || canRed);
    },
  });
  const showRewards = Boolean(loyaltyAccess.data);
  const allManagerPages = showRewards ? [...managerPages, managerRewardsPage] : managerPages;

  const rawSection = location.pathname.replace(/^\/dashboard\/manager\/?/, '').split('/')[0] || 'overview';
  const validSection = allManagerPages.some(p => p.key === rawSection) ? rawSection : 'overview';

  useEffect(() => {
    if (loyaltyAccess.isLoading && rawSection === 'rewards') return;
    if (!location.pathname.startsWith('/dashboard/manager/') || validSection !== rawSection) {
      navigate(`/dashboard/manager/${validSection}`, { replace: true });
    }
  }, [location.pathname, rawSection, validSection, navigate, loyaltyAccess.isLoading]);

  const access = useQuery({ queryKey: ['manager-access', user?.id], enabled: Boolean(user), queryFn: async () => {
    if (!user) throw new Error('Sign in required');
    const { data, error } = await supabase.from('farm_managers').select('*,profiles!farm_managers_profile_id_fkey(name)').eq('profile_id', user.id).single();
    if (error) throw error; return data;
  } });

  const reports = useQuery({ queryKey: ['manager-reports', user?.id], enabled: Boolean(user && access.data?.active), queryFn: async () => {
    if (!user) return [] as ManagerReportRow[];
    const { data, error } = await supabase.from('farm_manager_reports').select('*').eq('manager_id', user.id).order('report_month', { ascending: false });
    if (error) throw error;
    return (data || []) as unknown as ManagerReportRow[];
  } });

  const dueMonth = access.data?.active ? requiredReportMonth(access.data.onboarded_at) : null;
  const reportSubmitted = !dueMonth || (reports.data || []).some(r => r.report_month === dueMonth);
  const mustSubmitReport = Boolean(access.data?.active && !reports.isLoading && dueMonth && !reportSubmitted);

  const records = useQuery({ queryKey: ['manager-records', user?.id, access.data?.onboarded_at, reportSubmitted], enabled: Boolean(access.data?.active && !reports.isLoading && reportSubmitted), queryFn: async () => {
    const cutoff = access.data?.onboarded_at; if (!cutoff) throw new Error('Onboarding not found');
    const [daily, batch, sales, expenses, mortality] = await Promise.all([
      fetchAll<ManagerProduction>((a,b) => supabase.from('daily_production').select('id,date,created_at,crates,pieces,egg_type,comment,batch_id').gte('created_at', cutoff).order('created_at', { ascending: false }).order('id').range(a,b)),
      fetchAll<ManagerProduction>((a,b) => supabase.from('batch_egg_production').select('id,date,created_at,crates,pieces,cracked_pieces,notes,batch_id').gte('created_at', cutoff).order('created_at', { ascending: false }).order('id').range(a,b)),
      fetchAll<ManagerSale>((a,b) => supabase.from('sales_records').select('id,date,created_at,product_name,quantity,unit,total_amount,buyer_name,payment_status,batch_id').gte('created_at', cutoff).order('created_at', { ascending: false }).order('id').range(a,b)),
      fetchAll<ManagerExpense>((a,b) => supabase.from('miscellaneous_expenses').select('id,date,created_at,expense_type,amount,description,batch_id').gte('created_at', cutoff).order('created_at', { ascending: false }).order('id').range(a,b)),
      fetchAll<ManagerMortality>((a,b) => supabase.from('mortality_records').select('id,date,created_at,quantity_dead,reason,observation_notes,batch_id').gte('created_at', cutoff).order('created_at', { ascending: false }).order('id').range(a,b)),
    ]);
    return { production: [...daily, ...batch].sort((a,b) => b.created_at.localeCompare(a.created_at)), sales, expenses, mortality };
  } });

  const signOut = () => { void supabase.auth.signOut(); };
  const daysLeft = dueMonth ? daysRemainingForReport(dueMonth, new Date(), access.data?.resumed_at) : 0;
  const activeLabel = allManagerPages.find(p => p.key === validSection)?.label || 'Home';

  return (
    <div className="min-h-screen bg-background lg:pl-16">
      {!mustSubmitReport && access.data?.active && (
        <ManagerNavigation open={navOpen} setOpen={setNavOpen} signOut={signOut} showRewards={showRewards} />
      )}
      <header className="border-b bg-card sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {!mustSubmitReport && access.data?.active && (
              <Button variant="ghost" size="icon" aria-label="Open menu" onClick={() => setNavOpen(true)}>
                <Menu className="h-5 w-5" />
              </Button>
            )}
            <Sprout className="h-6 w-6 text-primary shrink-0" />
            <div className="min-w-0">
              <h1 className="font-semibold text-base sm:text-lg truncate">Agrocrest Farm</h1>
              <p className="text-xs text-muted-foreground truncate">Farm Manager · {access.data?.profiles?.name || 'Welcome'}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Button size="icon" variant="ghost" title="Refresh" aria-label="Refresh" onClick={() => { access.refetch(); reports.refetch(); records.refetch(); }}>
              <RefreshCw className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" aria-label="Sign out" title="Sign out" onClick={signOut}>
              <LogOut className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6 min-w-0">
        {access.isLoading || (access.data?.active && reports.isLoading) ? (
          <div className="py-16 text-center text-muted-foreground">Loading your farm dashboard…</div>
        ) : access.isError ? (
          <div role="alert" className="border-y py-8 space-y-3">
            <p>Unable to load your manager account.</p>
            <Button variant="outline" onClick={() => access.refetch()}>Retry</Button>
          </div>
        ) : !access.data?.active ? (
          <div className="max-w-md mx-auto py-16 text-center space-y-3">
            <AlertTriangle className="h-10 w-10 text-destructive mx-auto" />
            <h2 className="text-xl font-semibold">Access paused</h2>
            <p className="text-sm text-muted-foreground">
              {access.data?.pause_reason || 'Your manager access is currently paused. Contact the farm admin to resume access.'}
            </p>
          </div>
        ) : mustSubmitReport && dueMonth && user ? (
          <Dialog open modal onOpenChange={() => { /* mandatory — cannot dismiss until submitted */ }}>
            <DialogContent
              className="max-w-2xl max-h-[90dvh] overflow-y-auto [&>button]:hidden"
              onEscapeKeyDown={(e) => e.preventDefault()}
              onPointerDownOutside={(e) => e.preventDefault()}
              onInteractOutside={(e) => e.preventDefault()}
            >
              <DialogHeader>
                <DialogTitle>Monthly report required — {formatReportMonth(dueMonth)}</DialogTitle>
                <DialogDescription>
                  Submit your {formatReportMonth(dueMonth)} report (crates produced, total sales, total expenses, expected profit, observations, and additional notes) to generate your PDF and unlock your dashboard.
                  {daysLeft > 0
                    ? ` Access will pause automatically if not submitted within ${daysLeft} day${daysLeft === 1 ? '' : 's'}.`
                    : ' Please submit immediately to keep your access active.'}
                </DialogDescription>
              </DialogHeader>
              <MonthlyReportForm
                userId={user.id}
                managerName={access.data?.profiles?.name || 'Farm Manager'}
                reportMonth={dueMonth}
                onSubmitted={() => { reports.refetch(); records.refetch(); }}
              />
            </DialogContent>
          </Dialog>
        ) : (
          <>
            <div className="flex justify-between items-start gap-3">
              <div>
                <h2 className="text-2xl font-semibold">{activeLabel}</h2>
                <p className="text-xs text-muted-foreground mt-1">
                  {validSection === 'my-batch'
                    ? 'Batches granted for full details, historical records & operational recording'
                    : `From ${format(new Date(access.data.onboarded_at), 'dd MMM yyyy, HH:mm')} · Read-only operational records`}
                </p>
              </div>
            </div>

            {validSection === 'my-batch' && user ? (
              <ManagerMyBatchPage userId={user.id} />
            ) : validSection === 'rewards' && showRewards ? (
              <LoyaltyScannerPanel allowSearch={false} onActionComplete={() => records.refetch()} />
            ) : validSection === 'egg-calculator' ? (
              <ManagerEggCalculatorPage cutoff={access.data.onboarded_at} />
            ) : validSection === 'notes' && user ? (
              <ManagerNotes userId={user.id} />
            ) : validSection === 'reports' && user ? (
              <ManagerReportsPage
                userId={user.id}
                managerName={access.data?.profiles?.name || 'Farm Manager'}
                reports={reports.data || []}
                onSubmitted={() => reports.refetch()}
              />
            ) : records.isLoading ? (
              <div className="py-16 text-center text-muted-foreground">Loading records…</div>
            ) : records.isError ? (
              <div role="alert" className="border-y py-8 space-y-3">
                <p>Unable to load your records.</p>
                <Button variant="outline" onClick={() => records.refetch()}>Retry</Button>
              </div>
            ) : validSection === 'production' ? (
              <ManagerProductionPage rows={records.data?.production || []} />
            ) : validSection === 'expenses' ? (
              <ManagerExpensesPage rows={records.data?.expenses || []} />
            ) : validSection === 'sales' ? (
              <ManagerSalesPage rows={records.data?.sales || []} />
            ) : validSection === 'mortality' ? (
              <ManagerMortalityPage rows={records.data?.mortality || []} />
            ) : (
              <ManagerOverviewPage
                production={records.data?.production || []}
                sales={records.data?.sales || []}
                expenses={records.data?.expenses || []}
                mortality={records.data?.mortality || []}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}