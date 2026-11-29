import { supabase } from '@/integrations/supabase/client';

export const MANAGER_MEDIA_BUCKET = 'manager-media';

export async function uploadManagerMedia(
  folder: 'notes' | 'reports',
  userId: string,
  file: File | Blob,
  ext: string,
  subPath?: string
): Promise<string> {
  const cleanExt = ext.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'bin';
  const name = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${cleanExt}`;
  const path = subPath ? `${folder}/${userId}/${subPath}/${name}` : `${folder}/${userId}/${name}`;
  const { error } = await supabase.storage.from(MANAGER_MEDIA_BUCKET).upload(path, file, {
    contentType: file.type || undefined,
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return path;
}

export async function getSignedManagerMediaUrls(paths: string[]): Promise<Record<string, string>> {
  const unique = Array.from(new Set(paths.filter(Boolean)));
  if (!unique.length) return {};
  const { data, error } = await supabase.storage.from(MANAGER_MEDIA_BUCKET).createSignedUrls(unique, 3600);
  if (error || !data) return {};
  const out: Record<string, string> = {};
  for (const item of data) {
    if (item.path && item.signedUrl) out[item.path] = item.signedUrl;
  }
  return out;
}