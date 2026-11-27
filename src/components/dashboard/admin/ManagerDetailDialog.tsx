import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent } from '@/components/ui/card';
import { AlertTriangle, FileText, Layers, ShieldCheck, UserRoundCheck, Volume2 } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { formatReportMonth, requiredReportMonth } from '@/lib/managerMonthlyReport';
import { getSignedManagerMediaUrls } from '@/lib/managerMedia';

export interface AdminManagerRow {
  profile_id: string;
  onboarded_at: string;
  phone: string | null;
  preferences: string;
  active: boolean;
  pause_reason: string | null;
  paused_at: string | null;
  auto_paused_for_month: string | null;
  resumed_at: string | null;
  profiles: { name: string | null; email: string | null } | null;
}

interface Props {
  manager: AdminManagerRow | null;
  onClose: () => void;
  onToggleAccess: (manager: AdminManagerRow) => Promise<void>;
}

export default function ManagerDetailDialog({ manager, onClose, onToggleAccess }: Props) {
  const qc = useQueryClient();
  const [togglingBatch, setTogglingBatch] = useState<string | null>(null);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const batches = useQuery({
    queryKey: ['admin-all-batches-for-manager'],
    enabled: Boolean(manager),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('livestock_batches')
        .select('id, species, species_type, stage, date_acquired, is_active, current_quantity, branches(name)')
        .order('date_acquired', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const hiddenBatches = useQuery({
    queryKey: ['manager-hidden-batches', manager?.profile_id],
    enabled: Boolean(manager),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('farm_manager_hidden_batches')
        .select('batch_id')
        .eq('manager_id', manager!.profile_id);
      if (error) throw error;
      return new Set((data || []).map(r => r.batch_id));
    },
  });

  const reports = useQuery({
    queryKey: ['admin-manager-reports', manager?.profile_id],
    enabled: Boolean(manager),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('farm_manager_reports')
        .select('*')
        .eq('manager_id', manager!.profile_id)
        .order('report_month', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  useEffect(() => {
    const paths = (reports.data || []).flatMap(r => [...(r.image_paths || []), ...(r.voice_note_path ? [r.voice_note_path] : [])]);
    if (!paths.length) return;
    let cancelled = false;
    getSignedManagerMediaUrls(paths).then(urls => { if (!cancelled) setSignedUrls(prev => ({ ...prev, ...urls })); });
    return () => { cancelled = true; };
  }, [reports.data]);

  const toggleBatch = async (batchId: string, makeVisible: boolean) => {
    if (!manager) return;
    setTogglingBatch(batchId);
    try {
      if (makeVisible) {
        const { error } = await supabase
          .from('farm_manager_hidden_batches')
          .delete()
          .eq('manager_id', manager.profile_id)
          .eq('batch_id', batchId);
        if (error) throw error;
      } else {
        const { data: auth } = await supabase.auth.getUser();
        const { error } = await supabase.from('farm_manager_hidden_batches').insert({
          manager_id: manager.profile_id,
          batch_id: batchId,
          created_by: auth.user?.id ?? null,
        });
        if (error) throw error;
      }
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['manager-hidden-batches', manager.profile_id] }),
        qc.invalidateQueries({ queryKey: ['farm-managers-hidden-counts'] }),
      ]);
      toast.success(makeVisible ? 'Batch enabled for this manager' : 'Batch hidden from this manager');
    } catch (e: any) {
      toast.error(e?.message || 'Unable to update batch visibility');
    } finally {
      setTogglingBatch(null);
    }
  };

  if (!manager) return null;

  const hiddenSet = hiddenBatches.data || new Set<string>();
  const dueMonth = requiredReportMonth(manager.onboarded_at);
  const missingDueReport = dueMonth && !(reports.data || []).some(r => r.report_month === dueMonth);

  return (
    <>
      <Dialog open={Boolean(manager)} onOpenChange={v => { if (!v) onClose(); }}>
        <DialogContent className="max-w-2xl max-h-[90dvh] flex flex-col">
          <DialogHeader>
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle className="flex items-center gap-2">
                <UserRoundCheck className="h-5 w-5 text-primary" />
                {manager.profiles?.name || 'Farm Manager'}
              </DialogTitle>
              <Badge variant={manager.active ? 'secondary' : 'destructive'}>
                {manager.active ? 'Active' : 'Paused'}
              </Badge>
            </div>
            <DialogDescription className="break-all">
              {manager.profiles?.email || 'No email'} {manager.phone ? `· ${manager.phone}` : ''}
            </DialogDescription>
          </DialogHeader>

          <Tabs defaultValue="details" className="flex-1 flex flex-col min-h-0">
            <TabsList className="grid grid-cols-3 w-full">
              <TabsTrigger value="details">Details</TabsTrigger>
              <TabsTrigger value="batches" className="gap-1.5">
                <Layers className="h-3.5 w-3.5" /> Batches {hiddenSet.size > 0 ? `(${hiddenSet.size} off)` : ''}
              </TabsTrigger>
              <TabsTrigger value="reports" className="gap-1.5">
                <FileText className="h-3.5 w-3.5" /> Reports ({reports.data?.length || 0})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="details" className="space-y-4 overflow-y-auto pt-3">
              {!manager.active && manager.pause_reason && (
                <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 flex items-start gap-2.5 text-sm">
                  <AlertTriangle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                  <div>
                    <p className="font-medium text-destructive">Access paused</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{manager.pause_reason}</p>
                  </div>
                </div>
              )}
              {missingDueReport && manager.active && (
                <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-400">
                  {formatReportMonth(dueMonth)} monthly report has not been submitted yet.
                </div>
              )}
              <div className="rounded-lg border p-4 space-y-2 text-sm">
                <p className="flex items-center gap-2 text-muted-foreground">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
                  Records visible from {format(new Date(manager.onboarded_at), 'dd MMM yyyy, HH:mm')}
                </p>
                {manager.resumed_at && (
                  <p className="text-xs text-muted-foreground">
                    Last resumed: {format(new Date(manager.resumed_at), 'dd MMM yyyy, HH:mm')}
                  </p>
                )}
                {manager.preferences && (
                  <div className="pt-2 border-t">
                    <p className="text-xs font-medium text-muted-foreground mb-1">Preferences / notes</p>
                    <p className="whitespace-pre-wrap break-words">{manager.preferences}</p>
                  </div>
                )}
              </div>
              <Button
                variant={manager.active ? 'outline' : 'default'}
                onClick={() => onToggleAccess(manager)}
              >
                {manager.active ? 'Pause access' : 'Resume access'}
              </Button>
            </TabsContent>

            <TabsContent value="batches" className="space-y-3 overflow-y-auto pt-3 flex-1">
              <p className="text-xs text-muted-foreground">
                General farm records and enabled batches stay visible. Turning a batch off hides all egg production, sales, expenses, and mortality linked to that batch from this manager.
              </p>
              {batches.isLoading || hiddenBatches.isLoading ? (
                <p className="text-sm text-muted-foreground py-6">Loading batches…</p>
              ) : !batches.data?.length ? (
                <p className="text-sm text-muted-foreground py-6 text-center">No livestock batches recorded yet.</p>
              ) : (
                <div className="divide-y rounded-lg border">
                  {batches.data.map((b: any) => {
                    const visible = !hiddenSet.has(b.id);
                    const branchName = Array.isArray(b.branches) ? b.branches[0]?.name : b.branches?.name;
                    return (
                      <div key={b.id} className="p-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium text-sm capitalize">
                              {b.species_type || b.species}
                            </span>
                            {b.stage && <Badge variant="outline" className="text-[10px]">{b.stage}</Badge>}
                            {!b.is_active && <Badge variant="secondary" className="text-[10px]">Closed</Badge>}
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {branchName ? `${branchName} · ` : ''}Acquired {format(new Date(`${b.date_acquired}T12:00:00`), 'dd MMM yyyy')} · {b.current_quantity} current
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs text-muted-foreground">{visible ? 'Visible' : 'Hidden'}</span>
                          <Switch
                            checked={visible}
                            disabled={togglingBatch === b.id}
                            aria-label={`Toggle ${b.species_type || b.species} visibility`}
                            onCheckedChange={(checked) => toggleBatch(b.id, checked)}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </TabsContent>

            <TabsContent value="reports" className="space-y-3 overflow-y-auto pt-3 flex-1">
              {reports.isLoading ? (
                <p className="text-sm text-muted-foreground py-6">Loading monthly reports…</p>
              ) : !reports.data?.length ? (
                <div className="py-12 text-center text-muted-foreground">
                  <FileText className="h-8 w-8 mx-auto mb-2" />
                  <p className="text-sm">No monthly reports submitted yet.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {reports.data.map(r => (
                    <Card key={r.id}>
                      <CardContent className="p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="font-semibold text-sm">{formatReportMonth(r.report_month)}</h4>
                          <Badge variant="secondary" className="text-xs">
                            {format(new Date(r.submitted_at), 'dd MMM yyyy, HH:mm')}
                          </Badge>
                        </div>
                        {r.summary && <p className="text-sm whitespace-pre-wrap break-words">{r.summary}</p>}
                        {r.voice_note_path && (
                          <div className="rounded-md border p-3 bg-muted/20 space-y-1.5">
                            <p className="text-xs font-medium flex items-center gap-1.5 text-muted-foreground">
                              <Volume2 className="h-3.5 w-3.5" /> Voice note
                              {r.voice_note_duration_seconds ? ` (${Math.floor(r.voice_note_duration_seconds / 60)}:${String(r.voice_note_duration_seconds % 60).padStart(2, '0')})` : ''}
                            </p>
                            {signedUrls[r.voice_note_path] ? (
                              <audio controls src={signedUrls[r.voice_note_path]} className="w-full" />
                            ) : (
                              <p className="text-xs text-muted-foreground">Loading audio…</p>
                            )}
                          </div>
                        )}
                        {(r.image_paths || []).length > 0 && (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {(r.image_paths || []).map(path =>
                              signedUrls[path] ? (
                                <button key={path} type="button" onClick={() => setLightboxUrl(signedUrls[path])} className="overflow-hidden rounded-md border aspect-video bg-muted">
                                  <img src={signedUrls[path]} alt="Monthly report photo" className="h-full w-full object-cover" />
                                </button>
                              ) : (
                                <div key={path} className="aspect-video rounded-md bg-muted animate-pulse" />
                              )
                            )}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(lightboxUrl)} onOpenChange={() => setLightboxUrl(null)}>
        <DialogContent className="max-w-3xl p-2">
          <DialogHeader className="sr-only"><DialogTitle>Report photo</DialogTitle></DialogHeader>
          {lightboxUrl && <img src={lightboxUrl} alt="Monthly report photo full size" className="w-full max-h-[80dvh] object-contain rounded" />}
        </DialogContent>
      </Dialog>
    </>
  );
}