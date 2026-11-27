import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ImagePlus, Loader2, Mic, Square, Trash2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { formatReportMonth } from '@/lib/managerMonthlyReport';
import { uploadManagerMedia } from '@/lib/managerMedia';

const MAX_PHOTOS = 6;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_AUDIO_BYTES = 12 * 1024 * 1024;

interface Props {
  userId: string;
  reportMonth: string;
  onSubmitted: () => void;
}

export default function MonthlyReportForm({ userId, reportMonth, onSubmitted }: Props) {
  const qc = useQueryClient();
  const [summary, setSummary] = useState('');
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
      if (!summary.trim() && !audioBlob) throw new Error('Write your monthly summary or attach a voice note');
      const imagePaths: string[] = [];
      for (const p of photos) {
        const ext = p.file.name.split('.').pop() || 'jpg';
        imagePaths.push(await uploadManagerMedia('reports', userId, p.file, ext, reportMonth));
      }
      let voicePath: string | null = null;
      if (audioBlob) {
        voicePath = await uploadManagerMedia('reports', userId, audioBlob, audioExt, reportMonth);
      }
      const { error } = await supabase.from('farm_manager_reports').upsert({
        manager_id: userId,
        report_month: reportMonth,
        summary: summary.trim(),
        image_paths: imagePaths,
        voice_note_path: voicePath,
        voice_note_duration_seconds: voicePath && durationSec > 0 ? durationSec : null,
        submitted_at: new Date().toISOString(),
      }, { onConflict: 'manager_id,report_month' });
      if (error) throw error;
    },
    onSuccess: () => {
      photos.forEach(p => URL.revokeObjectURL(p.preview));
      setPhotos([]);
      clearAudio();
      setSummary('');
      qc.invalidateQueries({ queryKey: ['manager-reports', userId] });
      qc.invalidateQueries({ queryKey: ['manager-records'] });
      toast.success(`${formatReportMonth(reportMonth)} report submitted`);
      onSubmitted();
    },
    onError: (e: Error) => toast.error(e.message || 'Unable to submit report'),
  });

  const fmtTimer = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

  return (
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); submit.mutate(); }}>
      <div className="space-y-2">
        <Label htmlFor={`report-summary-${reportMonth}`}>Monthly report summary ({formatReportMonth(reportMonth)})</Label>
        <Textarea
          id={`report-summary-${reportMonth}`}
          rows={5}
          maxLength={10000}
          placeholder="Summarize farm operations, egg production trends, mortality notes, expenses, and key challenges for the month..."
          value={summary}
          onChange={e => setSummary(e.target.value)}
        />
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label>Farm photos (optional, up to {MAX_PHOTOS})</Label>
          <input ref={photoRef} type="file" accept="image/*" multiple className="hidden" onChange={pickPhotos} />
          <Button type="button" size="sm" variant="outline" disabled={photos.length >= MAX_PHOTOS} onClick={() => photoRef.current?.click()}>
            <ImagePlus className="h-4 w-4 mr-1" /> Add photos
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
        <Label>Voice note (optional)</Label>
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

      <Button type="submit" disabled={submit.isPending || recording} className="w-full">
        {submit.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
        Submit {formatReportMonth(reportMonth)} report
      </Button>
    </form>
  );
}