import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Download, Loader2, Volume2 } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import {
  daysInReportMonth,
  formatReportMonth,
  sumExpenseBreakdown,
  sumSalesBreakdown,
  type ManagerReportRow,
} from '@/lib/managerMonthlyReport';
import { buildManagerMonthlyReportPdf } from '@/lib/managerMonthlyReportPdf';

const ngn = (n: number | null | undefined) =>
  `₦${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

export default function MonthlyReportCard({
  report,
  managerName,
  signedUrls,
  onOpenLightbox,
}: {
  report: ManagerReportRow;
  managerName: string;
  signedUrls: Record<string, string>;
  onOpenLightbox: (url: string) => void;
}) {
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const periodDays = report.period_days || daysInReportMonth(report.report_month);
  const hasStructured =
    report.total_sales !== null &&
    report.total_sales !== undefined &&
    report.total_expenses !== null &&
    report.total_expenses !== undefined;

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      if (report.pdf_path && signedUrls[report.pdf_path]) {
        window.open(signedUrls[report.pdf_path], '_blank', 'noopener,noreferrer');
        return;
      }
      const imgUrls = (report.image_paths || []).map(p => signedUrls[p]).filter(Boolean);
      const { doc, filename } = await buildManagerMonthlyReportPdf(report, managerName, imgUrls);
      doc.save(filename);
    } catch {
      toast.error('Unable to open report PDF');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const eb = report.expense_breakdown;
  const sb = report.sales_breakdown;
  const salesTotals = sb ? sumSalesBreakdown(sb) : null;
  const expTotal = eb ? sumExpenseBreakdown(eb) : null;

  return (
    <Card>
      <CardContent className="p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-semibold text-base">
              {formatReportMonth(report.report_month)}{' '}
              <span className="text-xs font-normal text-muted-foreground">({periodDays} days)</span>
            </h4>
            <p className="text-xs text-muted-foreground">
              Submitted {format(new Date(report.submitted_at), 'dd MMM yyyy, HH:mm')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {report.pdf_emailed_at && <Badge variant="outline" className="text-xs">PDF emailed</Badge>}
            <Button type="button" size="sm" variant="outline" disabled={downloadingPdf} onClick={handleDownloadPdf}>
              {downloadingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <Download className="h-3.5 w-3.5 mr-1.5" />}
              PDF Report
            </Button>
          </div>
        </div>

        {hasStructured && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-md border bg-muted/20 p-2.5">
              <p className="text-[11px] text-muted-foreground">Crates produced</p>
              <p className="text-sm font-semibold mt-0.5">{Number(report.crates_produced || 0).toLocaleString()}</p>
            </div>
            <div className="rounded-md border bg-muted/20 p-2.5">
              <p className="text-[11px] text-muted-foreground">Total sales ({periodDays}d)</p>
              <p className="text-sm font-semibold mt-0.5">{ngn(report.total_sales)}</p>
            </div>
            <div className="rounded-md border bg-muted/20 p-2.5">
              <p className="text-[11px] text-muted-foreground">Total expenses</p>
              <p className="text-sm font-semibold mt-0.5">{ngn(report.total_expenses)}</p>
            </div>
            <div className="rounded-md border bg-primary/10 p-2.5">
              <p className="text-[11px] text-muted-foreground">Expected profit</p>
              <p className="text-sm font-semibold text-primary mt-0.5">{ngn(report.expected_profit)}</p>
            </div>
          </div>
        )}

        {sb && salesTotals && ((sb.egg_sales?.length || 0) > 0 || (sb.other_sales?.length || 0) > 0) && (
          <div className="rounded-md border p-3 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <p className="font-semibold uppercase tracking-wide text-muted-foreground">Sales Breakdown</p>
              <span className="font-semibold">{ngn(salesTotals.grandTotal)}</span>
            </div>
            {sb.egg_sales?.length > 0 && (
              <div className="space-y-1">
                <p className="font-medium text-foreground">
                  Egg Sales ({salesTotals.eggCrates.toLocaleString()} crates · {ngn(salesTotals.eggTotal)})
                </p>
                <div className="divide-y rounded border bg-background">
                  {sb.egg_sales.map((t, idx) => (
                    <div key={idx} className="flex flex-wrap justify-between gap-2 px-2.5 py-1.5">
                      <span>{Number(t.crates).toLocaleString()} crates @ {ngn(t.price_per_crate)}</span>
                      <span className="font-medium">{ngn(t.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {sb.other_sales?.length > 0 && (
              <div className="space-y-1">
                <p className="font-medium text-foreground">
                  Chicken &amp; Other Sales ({ngn(salesTotals.otherTotal)})
                </p>
                <div className="divide-y rounded border bg-background">
                  {sb.other_sales.map((item, idx) => (
                    <div key={idx} className="flex flex-wrap justify-between gap-2 px-2.5 py-1.5">
                      <span>
                        <span className="font-medium">{item.category}</span>
                        {item.description ? ` · ${item.description}` : ''}
                        {item.quantity ? ` (Qty: ${item.quantity}${item.unit_price ? ` @ ${ngn(item.unit_price)}` : ''})` : ''}
                      </span>
                      <span className="font-medium">{ngn(item.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {eb && expTotal !== null && (
          <div className="rounded-md border p-3 space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <p className="font-semibold uppercase tracking-wide text-muted-foreground">Expense Breakdown</p>
              <span className="font-semibold">{ngn(expTotal)}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {(
                [
                  ['Feed', eb.feed],
                  ['Transport', eb.transportation],
                  ['Salary', eb.salary],
                  ['Labour', eb.labour],
                  ['Misc.', eb.miscellaneous],
                ] as const
              ).map(([label, val]) => (
                <div key={label} className="rounded border bg-background px-2.5 py-1.5">
                  <p className="text-[11px] text-muted-foreground">{label}</p>
                  <p className="font-medium">{ngn(val)}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {report.observations?.trim() && (
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Observations</p>
            <p className="text-sm whitespace-pre-wrap break-words">{report.observations}</p>
          </div>
        )}

        {report.additional_notes?.trim() && (
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Additional Notes</p>
            <p className="text-sm whitespace-pre-wrap break-words">{report.additional_notes}</p>
          </div>
        )}

        {!report.observations?.trim() && !report.additional_notes?.trim() && report.summary && (
          <p className="text-sm whitespace-pre-wrap break-words">{report.summary}</p>
        )}

        {report.voice_note_path && (
          <div className="rounded-md border p-3 bg-muted/20 space-y-1.5">
            <p className="text-xs font-medium flex items-center gap-1.5 text-muted-foreground">
              <Volume2 className="h-3.5 w-3.5" /> Voice note
              {report.voice_note_duration_seconds
                ? ` (${Math.floor(report.voice_note_duration_seconds / 60)}:${String(report.voice_note_duration_seconds % 60).padStart(2, '0')})`
                : ''}
            </p>
            {signedUrls[report.voice_note_path] ? (
              <audio controls src={signedUrls[report.voice_note_path]} className="w-full" />
            ) : (
              <p className="text-xs text-muted-foreground">Loading audio…</p>
            )}
          </div>
        )}

        {(report.image_paths || []).length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Written Pages &amp; Farm Photos ({report.image_paths.length})
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(report.image_paths || []).map(path =>
                signedUrls[path] ? (
                  <button
                    key={path}
                    type="button"
                    onClick={() => onOpenLightbox(signedUrls[path])}
                    className="overflow-hidden rounded-md border aspect-video bg-muted"
                  >
                    <img src={signedUrls[path]} alt="Monthly report photo" className="h-full w-full object-cover" />
                  </button>
                ) : (
                  <div key={path} className="aspect-video rounded-md bg-muted animate-pulse" />
                )
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}