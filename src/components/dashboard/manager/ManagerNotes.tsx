import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Plus, Pencil, Trash2, StickyNote, ImagePlus, X, Loader2, Search } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { getSignedManagerMediaUrls, MANAGER_MEDIA_BUCKET, uploadManagerMedia } from '@/lib/managerMedia';
import { clearFormDraft, loadFormDraft, saveFormDraft } from '@/lib/formDraft';

const MAX_NOTE_IMAGES = 4;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export default function ManagerNotes({ userId }: { userId: string }) {
  const qc = useQueryClient(); const [page, setPage] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const noteDraftKey = `agrocrest_draft_manager_note_${userId}`;
  const [open, setOpen] = useState(false); const [id, setId] = useState<string | null>(null);
  const [title, setTitle] = useState(''); const [content, setContent] = useState('');
  const [existingPaths, setExistingPaths] = useState<string[]>([]);
  const [pendingFiles, setPendingFiles] = useState<{ file: File; preview: string }[]>([]);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!id && open && (title || content)) {
      saveFormDraft(noteDraftKey, { title, content });
    }
  }, [id, open, title, content, noteDraftKey]);

  const notes = useQuery({ queryKey: ['manager-notes', userId, page], queryFn: async () => {
    const { data, error, count } = await supabase.from('manager_notes').select('*', { count: 'exact' }).eq('owner_id', userId).order('created_at', { ascending: false }).range(page * 15, page * 15 + 14);
    if (error) throw error; return { rows: data, count: count || 0 };
  } });

  useEffect(() => {
    const paths = (notes.data?.rows || []).flatMap(r => r.image_paths || []);
    if (!paths.length) return;
    let cancelled = false;
    getSignedManagerMediaUrls(paths).then(urls => { if (!cancelled) setSignedUrls(prev => ({ ...prev, ...urls })); });
    return () => { cancelled = true; };
  }, [notes.data]);

  const resetForm = () => {
    pendingFiles.forEach(p => URL.revokeObjectURL(p.preview));
    setPendingFiles([]); setExistingPaths([]); setId(null); setTitle(''); setContent('');
  };

  const pickImages = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files || []);
    e.target.value = '';
    const remaining = MAX_NOTE_IMAGES - existingPaths.length - pendingFiles.length;
    if (remaining <= 0) { toast.error(`Maximum ${MAX_NOTE_IMAGES} photos per note`); return; }
    const added: { file: File; preview: string }[] = [];
    for (const file of list.slice(0, remaining)) {
      if (!file.type.startsWith('image/')) { toast.error(`${file.name} is not an image`); continue; }
      if (file.size > MAX_IMAGE_BYTES) { toast.error(`${file.name} exceeds 5MB`); continue; }
      added.push({ file, preview: URL.createObjectURL(file) });
    }
    if (added.length) setPendingFiles(prev => [...prev, ...added]);
  };

  const save = useMutation({ mutationFn: async () => {
    if (!title.trim() || !content.trim()) throw new Error('Enter a title and note');
    const uploaded: string[] = [];
    for (const item of pendingFiles) {
      const ext = item.file.name.split('.').pop() || 'jpg';
      uploaded.push(await uploadManagerMedia('notes', userId, item.file, ext));
    }
    const image_paths = [...existingPaths, ...uploaded];
    const result = id
      ? await supabase.from('manager_notes').update({ title: title.trim(), content: content.trim(), image_paths }).eq('id', id)
      : await supabase.from('manager_notes').insert({ owner_id: userId, title: title.trim(), content: content.trim(), image_paths });
    if (result.error) throw result.error;
  }, onSuccess: () => { if (!id) clearFormDraft(noteDraftKey); resetForm(); setOpen(false); qc.invalidateQueries({ queryKey: ['manager-notes', userId] }); toast.success('Note saved'); }, onError: e => toast.error(e.message) });

  const filteredNotes = useMemo(() => {
    const rows = notes.data?.rows || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(n =>
      `${n.title || ''} ${n.content || ''}`.toLowerCase().includes(q)
    );
  }, [notes.data?.rows, searchQuery]);

  const remove = async (noteId: string, paths: string[]) => {
    if (!window.confirm('Delete this note?')) return;
    const { error } = await supabase.from('manager_notes').delete().eq('id', noteId); if (error) return toast.error(error.message); qc.invalidateQueries({ queryKey: ['manager-notes', userId] });
    if (paths.length) await supabase.storage.from(MANAGER_MEDIA_BUCKET).remove(paths);
  };

  return <div className="space-y-4">
    <div className="flex flex-wrap justify-between items-center gap-2">
      <h2 className="text-xl font-semibold">My Notes</h2>
      <Button size="sm" onClick={() => {
        resetForm();
        const draft = loadFormDraft(noteDraftKey, { title: '', content: '' });
        if (draft.title || draft.content) { setTitle(draft.title); setContent(draft.content); }
        setOpen(true);
      }}><Plus className="h-4 w-4 mr-2" />New note</Button>
    </div>
    {(notes.data?.rows?.length || 0) > 0 && (
      <div className="relative max-w-sm">
        <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
        <Input
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder="Search notes by title or keyword…"
          className="h-9 pl-8 rounded-xl text-xs"
        />
      </div>
    )}
    {notes.isLoading ? <p className="text-muted-foreground">Loading notes…</p> : notes.isError ? <div role="alert">Unable to load notes.<Button variant="outline" className="ml-2" onClick={() => notes.refetch()}>Retry</Button></div> : !filteredNotes.length ? <div className="py-16 text-center text-muted-foreground"><StickyNote className="mx-auto mb-3 h-8 w-8" /><p>{searchQuery ? 'No notes match your search' : 'No notes yet'}</p></div> : <div className="grid gap-4 sm:grid-cols-2">{filteredNotes.map(n => <Card key={n.id}><CardContent className="p-4"><div className="flex items-start justify-between gap-2"><h3 className="font-semibold break-words min-w-0">{n.title}</h3><div className="flex shrink-0"><Button size="icon" variant="ghost" aria-label="Edit note" title="Edit note" onClick={() => { resetForm(); setId(n.id); setTitle(n.title); setContent(n.content); setExistingPaths(n.image_paths || []); setOpen(true); }}><Pencil className="h-4 w-4" /></Button><Button size="icon" variant="ghost" aria-label="Delete note" title="Delete note" onClick={() => remove(n.id, n.image_paths || [])}><Trash2 className="h-4 w-4 text-destructive" /></Button></div></div><p className="text-xs text-muted-foreground mb-3">{format(new Date(n.created_at), 'dd MMM yyyy, HH:mm')}</p><p className="text-sm whitespace-pre-wrap break-words">{n.content}</p>{(n.image_paths || []).length > 0 && <div className="mt-3 grid grid-cols-2 gap-2">{(n.image_paths || []).map(path => signedUrls[path] ? <button key={path} type="button" onClick={() => setLightboxUrl(signedUrls[path])} className="overflow-hidden rounded-md border aspect-video bg-muted"><img src={signedUrls[path]} alt="Note attachment" className="h-full w-full object-cover" /></button> : <div key={path} className="aspect-video rounded-md bg-muted animate-pulse" />)}</div>}</CardContent></Card>)}</div>}
    {(notes.data?.count || 0) > 15 && <div className="flex justify-end items-center gap-3"><Button variant="outline" size="sm" disabled={!page} onClick={() => setPage(page - 1)}>Previous</Button><span className="text-xs">{page + 1} / {Math.ceil((notes.data?.count || 0) / 15)}</span><Button variant="outline" size="sm" disabled={(page + 1) * 15 >= (notes.data?.count || 0)} onClick={() => setPage(page + 1)}>Next</Button></div>}
    <Dialog open={open} onOpenChange={v => { if (!v) resetForm(); setOpen(v); }}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{id ? 'Edit note' : 'New note'}</DialogTitle></DialogHeader><form className="space-y-4" onSubmit={e => { e.preventDefault(); save.mutate(); }}><div className="space-y-2"><Label htmlFor="note-title">Title</Label><Input id="note-title" required maxLength={200} value={title} onChange={e => setTitle(e.target.value)} /></div><div className="space-y-2"><Label htmlFor="note-content">Note</Label><Textarea id="note-content" required maxLength={10000} rows={5} value={content} onChange={e => setContent(e.target.value)} /></div>
      <div className="space-y-2">
        <div className="flex items-center justify-between"><Label>Photos (optional, up to {MAX_NOTE_IMAGES})</Label><input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={pickImages} /><Button type="button" size="sm" variant="outline" disabled={existingPaths.length + pendingFiles.length >= MAX_NOTE_IMAGES} onClick={() => fileRef.current?.click()}><ImagePlus className="h-4 w-4 mr-1" />Add photo</Button></div>
        {(existingPaths.length > 0 || pendingFiles.length > 0) && <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {existingPaths.map(path => <div key={path} className="relative rounded-md overflow-hidden border aspect-square bg-muted">{signedUrls[path] && <img src={signedUrls[path]} alt="Attached" className="h-full w-full object-cover" />}<Button type="button" size="icon" variant="destructive" className="absolute top-1 right-1 h-6 w-6" aria-label="Remove photo" onClick={() => setExistingPaths(prev => prev.filter(p => p !== path))}><X className="h-3 w-3" /></Button></div>)}
          {pendingFiles.map((p, idx) => <div key={p.preview} className="relative rounded-md overflow-hidden border aspect-square bg-muted"><img src={p.preview} alt="New attachment" className="h-full w-full object-cover" /><Button type="button" size="icon" variant="destructive" className="absolute top-1 right-1 h-6 w-6" aria-label="Remove photo" onClick={() => { URL.revokeObjectURL(p.preview); setPendingFiles(prev => prev.filter((_, i) => i !== idx)); }}><X className="h-3 w-3" /></Button></div>)}
        </div>}
      </div>
      <Button disabled={save.isPending} className="w-full">{save.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}Save note</Button>
    </form></DialogContent></Dialog>
    <Dialog open={Boolean(lightboxUrl)} onOpenChange={() => setLightboxUrl(null)}><DialogContent className="max-w-3xl p-2"><DialogHeader className="sr-only"><DialogTitle>Note photo</DialogTitle></DialogHeader>{lightboxUrl && <img src={lightboxUrl} alt="Note photo full size" className="w-full max-h-[80dvh] object-contain rounded" />}</DialogContent></Dialog>
  </div>;
}