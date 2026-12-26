import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { AlertCircle, ImagePlus, Loader2, Mic, Moon, Square, Trash2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { clearFormDraft, loadFormDraft, saveFormDraft } from '@/lib/formDraft';
import {
  daysInReportMonth,
  formatReportMonth,
  validateStructuredReport,
  type ManagerReportRow,
} from '@/lib/managerMonthlyReport';
import { uploadManagerMedia } from '@/lib/managerMedia';
import { buildManagerMonthlyReportPdf } from '@/lib/managerMonthlyReportPdf';
import {
  ExpenseBreakdownSection,
  SalesBreakdownSection,
  type EggSaleDraft,
  type ExpenseBreakdownDraft,
  type OtherSaleDraft,
} from './MonthlyReportBreakdownFields';

const MAX_PHOTOS = 6;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_AUDIO_BYTES = 12 * 1024 * 1024;

interface Props {
  userId: string;
  managerName?: string;
  reportMonth: string;
  onSubmitted: () => void;
}

const emptyExpenses: ExpenseBreakdownDraft = {
  feed: '',
  transportation: '',
  salary: '',
  labour: '',
  miscellaneous: '',
};

export default function MonthlyReportForm({ userId, managerName = 'Farm Manager', reportMonth, onSubmitted }: Props) {
  const qc = useQueryClient();
  const periodDays = daysInReportMonth(reportMonth);
  const draftKey = `agrocrest_draft_monthly_report_${userId}_${reportMonth}`;
  const initialDraft = loadFormDraft(draftKey, {
    cratesProduced: '',
    totalSales: '',
    totalExpenses: '',
    expectedProfit: '',
    observations: '',
    additionalNotes: '',
  });
  const [cratesProduced, setCratesProduced] = useState(initialDraft.cratesProduced);
  const [totalSales, setTotalSales] = useState(initialDraft.totalSales);
  const [totalExpenses, setTotalExpenses] = useState(initialDraft.totalExpenses);
  const [expectedProfit, setExpectedProfit] = useState(initialDraft.expectedProfit);
  const [profitEdited, setProfitEdited] = useState(false);
  const [observations, setObservations] = useState(initialDraft.observations);
  const [additionalNotes, setAdditionalNotes] = useState(initialDraft.additionalNotes);

  useEffect(() => {
    if (cratesProduced || totalSales || totalExpenses || observations || additionalNotes) {
      saveFormDraft(draftKey, {
        cratesProduced,
        totalSales,
        totalExpenses,
        expectedProfit,
        observations,
        additionalNotes,
      });
    }
  }, [draftKey, cratesProduced, totalSales, totalExpenses, expectedProfit, observations, additionalNotes]);
  const [useExpenseBreakdown, setUseExpenseBreakdown] = useState(false);
  const [expenseDraft, setExpenseDraft] = useState<ExpenseBreakdownDraft>(emptyExpenses);
  const [useSalesBreakdown, setUseSalesBreakdown] = useState(false);
  const [eggSales, setEggSales] = useState<EggSaleDraft[]>([{ crates: '', price_per_crate: '' }]);
  const [otherSales, setOtherSales] = useState<OtherSaleDraft[]>([]);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [photos, setPhotos] = useState<{ file: File; preview: string }[]>([]);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioExt, setAudioExt] = useState('webm');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [durationSec, setDurationSec] = useState(0);
  const [recording, setRecording] = useState(false);

  const photoRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop();
    };
  }, []);

  useEffect(() => {
    if (profitEdited) return;
    if (totalSales === '' && totalExpenses === '') { setExpectedProfit(''); return; }
    const s = Number(totalSales || 0);
    const e = Number(totalExpenses || 0);
    if (Number.isFinite(s) && Number.isFinite(e)) {
      setExpectedProfit(String(Math.round((s - e) * 100) / 100));
    }
  }, [totalSales, totalExpenses, profitEdited]);

  const clearAudio = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioBlob(null);
    setAudioUrl(null);
    setDurationSec(0);
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      toast.error('Voice recording is not supported in this browser. Upload an audio file instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : 'audio/webm';
      const rec = new MediaRecorder(stream, { mimeType: mime });
      chunksRef.current = [];
      rec.ondataavailable = (ev) => { if (ev.data.size > 0) chunksRef.current.push(ev.data); };
      rec.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(chunksRef.current, { type: mime });
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioBlob(blob);
        setAudioExt(mime.includes('mp4') ? 'm4a' : 'webm');
        setAudioUrl(URL.createObjectURL(blob));
      };
      clearAudio();
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
      const started = Date.now();
      timerRef.current = window.setInterval(() => setDurationSec(Math.floor((Date.now() - started) / 1000)), 500);
    } catch {
      toast.error('Microphone permission denied. You can upload a voice note file instead.');
    }
  };

  const stopRecording = () => {
    if (timerRef.current) { window.clearInterval(timerRef.current); timerRef.current = null; }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop();
    setRecording(false);
  };

  const pickPhotos = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    const slots = MAX_PHOTOS - photos.length;
    if (slots <= 0) { toast.error(`Maximum ${MAX_PHOTOS} photos allowed`); return; }
    const next: { file: File; preview: string }[] = [];
    for (const f of files.slice(0, slots)) {
      if (!f.type.startsWith('image/')) { toast.error(`${f.name} is not an image`); continue; }
      if (f.size > MAX_PHOTO_BYTES) { toast.error(`${f.name} is larger than 5MB`); continue; }
      next.push({ file: f, preview: URL.createObjectURL(f) });
    }
    if (next.length) setPhotos(prev => [...prev, ...next]);
  };

  const pickAudio = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!f.type.startsWith('audio/') && f.type !== 'video/webm') { toast.error('Select an audio file'); return; }
    if (f.size > MAX_AUDIO_BYTES) { toast.error('Audio file must be 12MB or smaller'); return; }
    clearAudio();
    setAudioBlob(f);
    setAudioExt(f.name.split('.').pop() || 'mp3');
    setAudioUrl(URL.createObjectURL(f));
  };

  const submit = useMutation({
    mutationFn: async () => {
      if (recording) throw new Error('Stop recording your voice note before submitting');
      const check = validateStructuredReport({
        reportMonth,
        cratesProduced,
        totalSales,
        totalExpenses,
        expectedProfit,
        observations,
        additionalNotes,
        useExpenseBreakdown,
        expenseBreakdown: expenseDraft,
        useSalesBreakdown,
        eggSales,
        otherSales,
      });
      if (!check.valid || !check.normalized) {
        setFormErrors(check.errors);
        throw new Error(check.errors[0] || 'Please fix the highlighted report fields');
      }
      setFormErrors([]);
      const norm = check.normalized;

      const imagePaths: string[] = [];
      for (const p of photos) {
        const ext = p.file.name.split('.').pop() || 'jpg';
        imagePaths.push(await uploadManagerMedia('reports', userId, p.file, ext, reportMonth));
      }
      let voicePath: string | null = null;
      if (audioBlob) {
        voicePath = await uploadManagerMedia('reports', userId, audioBlob, audioExt, reportMonth);
      }

      const submittedAt = new Date().toISOString();
      const draftReport: ManagerReportRow = {
        id: 'pending',
        report_month: reportMonth,
        summary: norm.observations,
        image_paths: imagePaths,
        voice_note_path: voicePath,
        voice_note_duration_seconds: voicePath && durationSec > 0 ? durationSec : null,
        submitted_at: submittedAt,
        ...norm,
      };

      const { blob: pdfBlob } = await buildManagerMonthlyReportPdf(
        draftReport,
        managerName,
        photos.map(p => p.file)
      );
      const pdfPath = await uploadManagerMedia(
        'reports',
        userId,
        new Blob([pdfBlob], { type: 'application/pdf' }),
        'pdf',
        reportMonth
      );

      const summaryText = `${norm.observations}\n\nAdditional notes: ${norm.additional_notes}`;
      const { error } = await supabase.from('farm_manager_reports').upsert({
        manager_id: userId,
        report_month: reportMonth,
        summary: summaryText,
        image_paths: imagePaths,
        voice_note_path: voicePath,
        voice_note_duration_seconds: voicePath && durationSec > 0 ? durationSec : null,
        submitted_at: submittedAt,
        period_days: norm.period_days,
        crates_produced: norm.crates_produced,
        total_sales: norm.total_sales,
        total_expenses: norm.total_expenses,
        expected_profit: norm.expected_profit,
        observations: norm.observations,
        additional_notes: norm.additional_notes,
        expense_breakdown: norm.expense_breakdown,
        sales_breakdown: norm.sales_breakdown,
        pdf_path: pdfPath,
      } as any, { onConflict: 'manager_id,report_month' });
      if (error) throw error;

      const { data: mailData, error: mailErr } = await supabase.functions.invoke('manager-monthly-report', {
        body: { action: 'notify_submitted', reportMonth },
      });
      return { emailSent: !mailErr && Boolean(mailData?.success) };
    },
    onSuccess: (res) => {
      clearFormDraft(draftKey);
      photos.forEach(p => URL.revokeObjectURL(p.preview));
      setPhotos([]);
      clearAudio();
      setCratesProduced('');
      setTotalSales('');
      setTotalExpenses('');
      setExpectedProfit('');
      setProfitEdited(false);
      setObservations('');
      setAdditionalNotes('');
      setUseExpenseBreakdown(false);
      setExpenseDraft(emptyExpenses);
      setUseSalesBreakdown(false);
      setEggSales([{ crates: '', price_per_crate: '' }]);
      setOtherSales([]);
      setFormErrors([]);
      qc.invalidateQueries({ queryKey: ['manager-reports', userId] });
      qc.invalidateQueries({ queryKey: ['manager-records'] });
      toast.success(
        res?.emailSent
          ? `${formatReportMonth(reportMonth)} report submitted — PDF emailed to you and admin`
          : `${formatReportMonth(reportMonth)} report saved & PDF ready in dashboard (email notification could not be sent)`
      );
      onSubmitted();
    },
    onError: (e: Error) => toast.error(e.message || 'Unable to submit report'),
  });

  const fmtTimer = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  const numSales = Number.isFinite(Number(totalSales)) ? Number(totalSales) : 0;
  const numExpenses = Number.isFinite(Number(totalExpenses)) ? Number(totalExpenses) : 0;

  return (
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); submit.mutate(); }}>
      <div className="flex items-start gap-2 rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
        <Moon className="h-4 w-4 text-primary shrink-0 mt-0.5" />
        <span>
          <b>{formatReportMonth(reportMonth)} ({periodDays} days):</b> Submit on the night of month end once all crates produced and sales up to the end of the day are counted. All core fields are required; breakdowns, written-page photos (up to 6), and voice note are optional.
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor={`crates-${reportMonth}`}>Crates produced (up to end of day) *</Label>
          <Input id={`crates-${reportMonth}`} type="number" min="0" step="any" required placeholder="e.g. 520" value={cratesProduced} onChange={e => setCratesProduced(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`sales-${reportMonth}`}>Total sales — last {periodDays} days (₦) *</Label>
          <Input id={`sales-${reportMonth}`} type="number" min="0" step="any" required placeholder="e.g. 2750000" value={totalSales} onChange={e => setTotalSales(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`expenses-${reportMonth}`}>Total expenses (₦) *</Label>
          <Input id={`expenses-${reportMonth}`} type="number" min="0" step="any" required placeholder="e.g. 1200000" value={totalExpenses} onChange={e => setTotalExpenses(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor={`profit-${reportMonth}`}>Expected profit (₦) *</Label>
            {profitEdited && (
              <button type="button" className="text-[11px] text-primary hover:underline" onClick={() => setProfitEdited(false)}>
                Auto (Sales − Expenses)
              </button>
            )}
          </div>
          <Input
            id={`profit-${reportMonth}`}
            type="number"
            step="any"
            required
            placeholder="Sales minus expenses"
            value={expectedProfit}
            onChange={e => { setProfitEdited(true); setExpectedProfit(e.target.value); }}
          />
        </div>
      </div>

      <SalesBreakdownSection
        enabled={useSalesBreakdown}
        onToggle={setUseSalesBreakdown}
        eggSales={eggSales}
        onChangeEggSales={setEggSales}
        otherSales={otherSales}
        onChangeOtherSales={setOtherSales}
        totalSales={numSales}
      />

      <ExpenseBreakdownSection
        enabled={useExpenseBreakdown}
        onToggle={setUseExpenseBreakdown}
        draft={expenseDraft}
        onChange={setExpenseDraft}
        totalExpenses={numExpenses}
      />

      <div className="space-y-1.5">
        <Label htmlFor={`obs-${reportMonth}`}>Observations *</Label>
        <Textarea
          id={`obs-${reportMonth}`}
          rows={3}
          required
          maxLength={6000}
          placeholder="Flock health, laying performance, mortality notes, feed quality, or operational issues observed..."
          value={observations}
          onChange={e => setObservations(e.target.value)}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`notes-${reportMonth}`}>Additional notes *</Label>
        <Textarea
          id={`notes-${reportMonth}`}
          rows={3}
          required
          maxLength={6000}
          placeholder="Requests for next month, pending buyer balances, stock needs, or extra context..."
          value={additionalNotes}
          onChange={e => setAdditionalNotes(e.target.value)}
        />
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label>Written report pages / farm photos (optional, up to {MAX_PHOTOS} images)</Label>
          <input ref={photoRef} type="file" accept="image/*" multiple className="hidden" onChange={pickPhotos} />
          <Button type="button" size="sm" variant="outline" disabled={photos.length >= MAX_PHOTOS} onClick={() => photoRef.current?.click()}>
            <ImagePlus className="h-4 w-4 mr-1" /> Add images ({photos.length}/{MAX_PHOTOS})
          </Button>
        </div>
        {photos.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {photos.map((p, idx) => (
              <div key={p.preview} className="relative rounded-md overflow-hidden border aspect-square bg-muted">
                <img src={p.preview} alt="Report photo" className="h-full w-full object-cover" />
                <Button type="button" size="icon" variant="destructive" className="absolute top-1 right-1 h-6 w-6" aria-label="Remove photo" onClick={() => { URL.revokeObjectURL(p.preview); setPhotos(prev => prev.filter((_, i) => i !== idx)); }}>
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-2 rounded-lg border p-3 bg-muted/20">
        <Label>Voice recording to explain better (optional)</Label>
        <div className="flex flex-wrap items-center gap-2">
          {!recording ? (
            <Button type="button" size="sm" variant="outline" onClick={startRecording}>
              <Mic className="h-4 w-4 mr-1" /> {audioBlob ? 'Re-record voice note' : 'Record voice note'}
            </Button>
          ) : (
            <Button type="button" size="sm" variant="destructive" onClick={stopRecording}>
              <Square className="h-3.5 w-3.5 mr-1" /> Stop recording ({fmtTimer(durationSec)})
            </Button>
          )}
          <input ref={audioRef} type="file" accept="audio/*,video/webm" className="hidden" onChange={pickAudio} />
          <Button type="button" size="sm" variant="ghost" disabled={recording} onClick={() => audioRef.current?.click()}>
            <Upload className="h-4 w-4 mr-1" /> Upload audio
          </Button>
          {audioBlob && !recording && (
            <Button type="button" size="sm" variant="ghost" className="text-destructive" onClick={clearAudio}>
              <Trash2 className="h-4 w-4 mr-1" /> Remove
            </Button>
          )}
        </div>
        {audioUrl && !recording && <audio controls src={audioUrl} className="w-full mt-2" />}
      </div>

      {formErrors.length > 0 && (
        <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive space-y-1">
          <p className="font-semibold flex items-center gap-1.5"><AlertCircle className="h-3.5 w-3.5" /> Please check your report:</p>
          <ul className="list-disc pl-5 space-y-0.5">
            {formErrors.map((err, i) => <li key={i}>{err}</li>)}
          </ul>
        </div>
      )}

      <Button type="submit" disabled={submit.isPending || recording} className="w-full">
        {submit.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
        {submit.isPending ? 'Generating PDF & sending report…' : `Submit ${formatReportMonth(reportMonth)} report & generate PDF`}
      </Button>
    </form>
  );
}