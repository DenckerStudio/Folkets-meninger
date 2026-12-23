import { getServiceSupabase } from '@/lib/supabase';
import { PDF_CACHE_BUCKET } from '@/lib/pdf/config';

export async function readPdfFromCache(objectPath: string): Promise<Uint8Array | null> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  const service = getServiceSupabase();
  const { data, error } = await service.storage.from(PDF_CACHE_BUCKET).download(objectPath);
  if (error || !data) return null;
  const buffer = await data.arrayBuffer();
  if (!buffer.byteLength) return null;
  return new Uint8Array(buffer);
}

export async function writePdfToCache(objectPath: string, pdf: Uint8Array): Promise<void> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  const service = getServiceSupabase();
  await service.storage.from(PDF_CACHE_BUCKET).upload(objectPath, pdf, {
    contentType: 'application/pdf',
    upsert: true,
    cacheControl: '86400',
  });
}