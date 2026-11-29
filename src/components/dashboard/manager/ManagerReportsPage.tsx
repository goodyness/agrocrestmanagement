import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CheckCircle2, FileText } from 'lucide-react';
import { currentCalendarMonth, formatReportMonth, type ManagerReportRow } from '@/lib/managerMonthlyReport';
import { getSignedManagerMediaUrls } from '@/lib/managerMedia';
import MonthlyReportForm from './MonthlyReportForm';
import MonthlyReportCard from './MonthlyReportCard';

export type { ManagerReportRow };

export default function ManagerReportsPage({
  userId,
  managerName,
  reports,
  onSubmitted,
}: {
  userId: string;
  managerName: string;
  reports: ManagerReportRow[];
  onSubmitted: () => void;
}) {
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const thisMonth = currentCalendarMonth();
  const hasThisMonth = reports.some(r => r.report_month === thisMonth);

  useEffect(() => {
    const paths = reports.flatMap(r => [
      ...(r.image_paths || []),
      ...(r.voice_note_path ? [r.voice_note_path] : []),
      ...(r.pdf_path ? [r.pdf_path] : []),
    ]);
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
          Submit your structured end-of-month report on month-end night. A neat PDF is generated automatically and emailed to both you and the admin.
        </p>
      </div>

      {!hasThisMonth ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Submit {formatReportMonth(thisMonth)} report</CardTitle>
          </CardHeader>
          <CardContent>
            <MonthlyReportForm userId={userId} managerName={managerName} reportMonth={thisMonth} onSubmitted={onSubmitted} />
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
              <MonthlyReportCard
                key={r.id}
                report={r}
                managerName={managerName}
                signedUrls={signedUrls}
                onOpenLightbox={setLightboxUrl}
              />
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