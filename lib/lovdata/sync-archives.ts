import { createWriteStream } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { extractTarBz2ToDirectory } from '@/lib/lovdata/extract-tar-bz2';
import { lovdataPublicUrl } from '@/lib/lovdata/meili-document-id';
import {
  extractLovdataParagraphs,
  parseLovdataHtmlDocument,
  type LovdataParagraphDoc,
} from '@/lib/lovdata/parse-document';
import {
  ensureLovdataMeilisearchIndex,
  upsertLovdataDocuments,
} from '@/lib/lovdata/meilisearch-index';
import { getServiceSupabase } from '@/lib/supabase';
import { patchLovdataSyncJob } from '@/lib/lovdata/sync-job-state';

const LOVDATA_LIST_URL = 'https://api.lovdata.no/v1/publicData/list';
const LOVDATA_GET_URL = 'https://api.lovdata.no/v1/publicData/get';

const ARCHIVES = [
  { name: 'gjeldende-lover.tar.bz2', kind: 'lov' as const },
  { name: 'gjeldende-sentrale-forskrifter.tar.bz2', kind: 'forskrift' as const },
];

export type LovdataArchiveMeta = {
  filename: string;
  lastModified: string;
  sizeBytes: string;
};

export async function fetchLovdataArchiveList(
  fetchImpl: typeof fetch = fetch,
): Promise<LovdataArchiveMeta[]> {
  const res = await fetchImpl(LOVDATA_LIST_URL, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Lovdata list HTTP ${res.status}`);
  const json = (await res.json()) as Array<Record<string, unknown>>;
  return json
    .map((row) => ({
      filename: String(row.filename ?? ''),
      lastModified: String(row.lastModified ?? ''),
      sizeBytes: String(row.sizeBytes ?? ''),
    }))
    .filter((row) => row.filename);
}

async function readStoredArchiveModified(archiveName: string): Promise<string | null> {
  const supabase = getServiceSupabase();
  const { data } = await supabase
    .from('lovdata_index_state')
    .select('last_modified')
    .eq('archive_name', archiveName)
    .maybeSingle();
  const raw = data?.last_modified;
  return typeof raw === 'string' ? raw : null;
}

async function storeArchiveSyncState(input: {
  archiveName: string;
  lastModified: string;
  documentCount: number;
}): Promise<void> {
  if (input.documentCount <= 0) {
    throw new Error(`Nekter å lagre synk-state for ${input.archiveName} uten dokumenter`);
  }
  const supabase = getServiceSupabase();
  const { error } = await supabase.from('lovdata_index_state').upsert({
    archive_name: input.archiveName,
    last_modified: input.lastModified,
    document_count: input.documentCount,
    synced_at: new Date().toISOString(),
  });
  if (error) throw error;
}

async function downloadArchive(
  filename: string,
  destPath: string,
  fetchImpl: typeof fetch,
): Promise<void> {
  const res = await fetchImpl(`${LOVDATA_GET_URL}/${encodeURIComponent(filename)}`, {
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Lovdata get ${filename} HTTP ${res.status}`);
  const body = res.body;
  if (!body) throw new Error('Lovdata get mangler body');
  await pipeline(Readable.fromWeb(body as never), createWriteStream(destPath));
}

async function collectDocumentFiles(root: string): Promise<string[]> {
  const { readdir } = await import('node:fs/promises');
  const files: string[] = [];
  async function walk(dir: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (
        entry.isFile() &&
        (entry.name.endsWith('.html') || entry.name.endsWith('.xml'))
      ) {
        files.push(full);
      }
    }
  }
  await walk(root);
  return files;
}

export type LovdataSyncResult = {
  ok: true;
  archives: Array<{ name: string; skipped: boolean; documents: number }>;
  totalParagraphs: number;
  sampleLinkChecked: string | null;
};

export async function syncLovdataArchives(options: {
  force?: boolean;
  fetchImpl?: typeof fetch;
  maxFilesPerArchive?: number;
}): Promise<LovdataSyncResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const ensured = await ensureLovdataMeilisearchIndex();
  if (!ensured.ok) throw new Error(ensured.error ?? 'Meilisearch');

  const list = await fetchLovdataArchiveList(fetchImpl);
  const results: LovdataSyncResult['archives'] = [];
  let totalParagraphs = 0;
  let sampleLinkChecked: string | null = null;

  for (const archive of ARCHIVES) {
    const meta = list.find((row) => row.filename === archive.name);
    if (!meta?.lastModified) {
      results.push({ name: archive.name, skipped: true, documents: 0 });
      continue;
    }
    const stored = await readStoredArchiveModified(archive.name);
    if (!options.force && stored && stored === meta.lastModified) {
      results.push({ name: archive.name, skipped: true, documents: 0 });
      continue;
    }

    await patchLovdataSyncJob({ progress: { phase: 'archive', archive: archive.name } });

    const workDir = await mkdtemp(join(tmpdir(), 'lovdata-sync-'));
    const archivePath = join(workDir, archive.name);
    const extractDir = join(workDir, 'extract');
    try {
      const { mkdir } = await import('node:fs/promises');
      await mkdir(extractDir, { recursive: true });
      await downloadArchive(archive.name, archivePath, fetchImpl);
      await extractTarBz2ToDirectory(archivePath, extractDir);
      const docFiles = await collectDocumentFiles(extractDir);
      const cap = options.maxFilesPerArchive ?? docFiles.length;
      const docs: LovdataParagraphDoc[] = [];
      for (const filePath of docFiles.slice(0, cap)) {
        const html = await readFile(filePath, 'utf8');
        const parsed = parseLovdataHtmlDocument(html, archive.kind);
        if (!parsed) continue;
        docs.push(...extractLovdataParagraphs(html, parsed));
        if (docs.length >= 50_000) break;
      }
      if (docs.length === 0) {
        throw new Error(`${archive.name}: ingen paragrafer indeksert`);
      }
      const upserted = await upsertLovdataDocuments(docs);
      if (!upserted.ok || upserted.count <= 0) {
        throw new Error(upserted.error ?? `${archive.name}: Meilisearch-upsert feilet`);
      }
      await storeArchiveSyncState({
        archiveName: archive.name,
        lastModified: meta.lastModified,
        documentCount: upserted.count,
      });
      totalParagraphs += upserted.count;
      results.push({ name: archive.name, skipped: false, documents: upserted.count });
      if (!sampleLinkChecked && docs[0]?.lovdata_url) {
        const head = await fetchImpl(docs[0].lovdata_url, { method: 'HEAD', cache: 'no-store' });
        if (!head.ok) {
          throw new Error(`Lovdata-lenke ga HTTP ${head.status}: ${docs[0].lovdata_url}`);
        }
        sampleLinkChecked = docs[0].lovdata_url;
      }
    } finally {
      await rm(workDir, { recursive: true, force: true });
    }
  }

  if (totalParagraphs <= 0 && results.every((r) => r.skipped)) {
    return { ok: true, archives: results, totalParagraphs: 0, sampleLinkChecked };
  }
  if (totalParagraphs <= 0) {
    throw new Error('Ingen Lovdata-dokumenter ble indeksert');
  }

  return { ok: true, archives: results, totalParagraphs, sampleLinkChecked };
}

export function verifyLovdataSampleUrl(dokid: string): string {
  return lovdataPublicUrl(dokid);
}