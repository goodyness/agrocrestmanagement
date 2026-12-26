import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ArrowRight, Layers, Loader2, Lock, Sprout } from 'lucide-react';
import { format } from 'date-fns';
import BatchDetailView from '../admin/livestock/BatchDetailView';
import { getBatchDisplayName } from '@/lib/batchName';

interface Props {
  userId: string;
}

export default function ManagerMyBatchPage({ userId }: Props) {
  const location = useLocation();
  const navigate = useNavigate();

  const pathParts = location.pathname.replace(/^\/dashboard\/manager\/my-batch\/?/, '').split('/').filter(Boolean);
  const selectedBatchId = pathParts[0] || null;

  const grantedBatches = useQuery({
    queryKey: ['manager-granted-batches', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const [grantsRes, hiddenRes] = await Promise.all([
        (supabase as any)
          .from('farm_manager_batch_grants')
          .select('batch_id, created_at')
          .eq('manager_id', userId),
        supabase
          .from('farm_manager_hidden_batches')
          .select('batch_id')
          .eq('manager_id', userId),
      ]);

      if (grantsRes.error) {
        const msg = String(grantsRes.error.message || '');
        if (msg.includes('farm_manager_batch_grants') && (msg.includes('does not exist') || msg.includes('schema cache'))) {
          return { batches: [] as any[], migrationPending: true };
        }
        throw grantsRes.error;
      }

      const hiddenIds = new Set(((hiddenRes.data as Array<{ batch_id: string }> | null) || []).map((r) => r.batch_id));
      const allowedIds = (((grantsRes.data as Array<{ batch_id: string }> | null) || [])
        .map((r) => r.batch_id)
        .filter((id) => !hiddenIds.has(id)));

      if (!allowedIds.length) {
        return { batches: [] as any[], migrationPending: false };
      }

      const { data: batches, error: batchErr } = await supabase
        .from('livestock_batches')
        .select('*, branches(name)')
        .in('id', allowedIds)
        .order('date_acquired', { ascending: false });

      if (batchErr) throw batchErr;
      return { batches: (batches || []) as any[], migrationPending: false };
    },
  });

  const batches = grantedBatches.data?.batches || [];
  const migrationPending = Boolean(grantedBatches.data?.migrationPending);

  const selectedBatch = useMemo(
    () => (selectedBatchId ? batches.find((b) => b.id === selectedBatchId) || null : null),
    [batches, selectedBatchId]
  );

  if (grantedBatches.isLoading) {
    return (
      <Card className="rounded-[22px]">
        <CardContent className="py-12 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading your granted batches…
        </CardContent>
      </Card>
    );
  }

  if (grantedBatches.isError) {
    return (
      <Card className="rounded-[22px]">
        <CardContent className="py-12 text-center space-y-3">
          <p className="text-sm font-medium text-destructive">Unable to load your batches</p>
          <p className="text-xs text-muted-foreground">{(grantedBatches.error as Error)?.message}</p>
          <Button variant="outline" size="sm" onClick={() => grantedBatches.refetch()}>
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (selectedBatchId && selectedBatch) {
    return (
      <BatchDetailView
        batch={selectedBatch}
        managerMode
        onBack={() => navigate('/dashboard/manager/my-batch')}
      />
    );
  }

  if (selectedBatchId && !selectedBatch) {
    return (
      <Card className="rounded-[22px]">
        <CardContent className="py-12 text-center space-y-3">
          <Lock className="h-9 w-9 mx-auto text-muted-foreground opacity-60" />
          <p className="font-medium text-sm">Batch details access not granted</p>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            You do not have batch details access for this batch, or the farm admin has disabled it.
          </p>
          <Button variant="outline" size="sm" onClick={() => navigate('/dashboard/manager/my-batch')}>
            Back to My Batch
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (migrationPending || batches.length === 0) {
    return (
      <Card className="rounded-[22px]">
        <CardContent className="py-14 text-center space-y-2.5 text-muted-foreground">
          <Layers className="h-10 w-10 mx-auto opacity-40" />
          <p className="font-medium text-foreground text-sm">No batches granted for detailed access yet</p>
          <p className="text-xs max-w-md mx-auto">
            When the farm admin enables <b>Allow Batch Details</b> for a batch under your manager settings, it will appear here with full operational tabs and historical records.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {batches.map((b: any) => {
          const branchName = Array.isArray(b.branches) ? b.branches[0]?.name : b.branches?.name;
          const isLayer = b.species === 'chicken' && b.species_type === 'layer';
          return (
            <Card
              key={b.id}
              className="rounded-[22px] border border-border hover:border-primary/40 transition cursor-pointer group"
              onClick={() => navigate(`/dashboard/manager/my-batch/${b.id}`)}
            >
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Sprout className="h-4 w-4 text-primary shrink-0" />
                      <h3 className="font-semibold text-sm sm:text-base truncate">
                        {getBatchDisplayName(b)}
                      </h3>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 capitalize">
                      {b.species_type || b.species}
                      {b.stage ? ` · ${String(b.stage).replace(/_/g, ' ')}` : ''}
                      {branchName ? ` · ${branchName}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isLayer && <Badge variant="secondary" className="text-[10px]">Layers</Badge>}
                    <Badge variant={b.is_active ? 'outline' : 'secondary'} className="text-[10px]">
                      {b.is_active ? 'Active' : 'Closed'}
                    </Badge>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted/50 p-2.5 text-center">
                  <div>
                    <p className="text-sm font-bold">{b.current_quantity}</p>
                    <p className="text-[10px] text-muted-foreground">Current</p>
                  </div>
                  <div>
                    <p className="text-sm font-bold">{b.age_weeks ?? 0} wks</p>
                    <p className="text-[10px] text-muted-foreground">Age</p>
                  </div>
                  <div>
                    <p className="text-sm font-bold">
                      {b.date_acquired ? format(new Date(`${b.date_acquired}T12:00:00`), 'dd MMM') : '—'}
                    </p>
                    <p className="text-[10px] text-muted-foreground">Acquired</p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-muted-foreground">
                    Full batch details &amp; operational recording enabled
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-primary group-hover:translate-x-0.5 transition">
                    Open <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
