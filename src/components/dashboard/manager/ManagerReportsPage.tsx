import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CheckCircle2, FileText, Volume2 } from 'lucide-react';
import { format } from 'date-fns';
import { currentCalendarMonth, formatReportMonth } from '@/lib/managerMonthlyReport';
import { getSignedManagerMediaUrls } from '@/lib/managerMedia';
import MonthlyReportForm from './MonthlyReportForm';

export interface ManagerReportRow {
  id: string;
  report_month: string;
  summary: string;
  image_paths: string[];
  voice_note_path: string | null;
  voice_note_duration_seconds: number | null;
  submitted_at: string;
}

export default function ManagerReportsPage({
  userId,
  reports,
  onSubmitted,
}: {
  userId: string;
  reports: ManagerReportRow[];
  onSubmitted: () => void;
}) {
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const thisMonth = currentCalendarMonth();
  const hasThisMonth = reports.some(r => r.report_month === thisMonth);

  useEffect(() => {
    const paths = reports.flatMap(r => [...(r.image_paths || []), ...(r.voice_note_path ? [r.voice_note_path] : [])]);
    if (!paths.length) return;
    let cancelled = false;
    getSignedManagerMediaUrls(paths).then(urls => { if (!cancelled) setSignedUrls(prev => ({ ...prev, ...urls })); });
    return () => { cancelled = true; };
  }, [reports]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Monthly Reports</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Submit your end-of-month summary with farm photos and an optional voice note for the admin.
        </p>
      </div>

      {!hasThisMonth ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Submit {formatReportMonth(thisMonth)} report</CardTitle>
          </CardHeader>
          <CardContent>
            <MonthlyReportForm userId={userId} reportMonth={thisMonth} onSubmitted={onSubmitted} />
          </CardContent>
        </Card>
      ) : (
        <div className="flex items-center gap-2 rounded-lg border bg-muted/30 p-4 text-sm">
          <CheckCircle2 className="h-5 w-5 text-primary shrink-0" />
          <span>Your {formatReportMonth(thisMonth)} report has been submitted.</span>
        </div>
      )}

      <section className="space-y-3">
        <h3 className="font-semibold">Submitted reports ({reports.length})</h3>
        {!reports.length ? (
          <div className="py-12 text-center text-muted-foreground">
            <FileText className="mx-auto mb-2 h-8 w-8" />
            <p>No monthly reports submitted yet</p>
          </div>
        ) : (
          <div className="space-y-4">
            {reports.map(r => (
              <Card key={r.id}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-semibold">{formatReportMonth(r.report_month)}</h4>
                    <Badge variant="secondary">Submitted {format(new Date(r.submitted_at), 'dd MMM yyyy, HH:mm')}</Badge>
                  </div>
                  {r.summary && <p className="text-sm whitespace-pre-wrap break-words">{r.summary}</p>}
                  {r.voice_note_path && (
                    <div className="rounded-md border p-3 bg-muted/20 space-y-1">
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
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(r.image_paths || []).map(path =>
                        signedUrls[path] ? (
                          <button key={path} type="button" onClick={() => setLightboxUrl(signedUrls[path])} className="overflow-hidden rounded-md border aspect-video bg-muted">
                            <img src={signedUrls[path]} alt="Report photo" className="h-full w-full object-cover" />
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
      </section>

      <Dialog open={Boolean(lightboxUrl)} onOpenChange={() => setLightboxUrl(null)}>
        <DialogContent className="max-w-3xl p-2">
          <DialogHeader className="sr-only"><DialogTitle>Report photo</DialogTitle></DialogHeader>
          {lightboxUrl && <img src={lightboxUrl} alt="Report photo full size" className="w-full max-h-[80dvh] object-contain rounded" />}
        </DialogContent>
      </Dialog>
    </div>
  );
}