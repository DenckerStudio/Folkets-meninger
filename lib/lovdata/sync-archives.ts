import { createWriteStream } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { extractTarBz2ToDirectory } from '@/lib/lovdata/extract-tar-bz2';
import { lovdataPublicUrl } from '@/lib/lovdata/meili-document-id';
import {
  auditLovdataParagraphLabels,
  extractLovdataParagraphs,
  parseLovdataHtmlDocument,
  type LovdataParagraphDoc,
} from '@/lib/lovdata/parse-document';
import {
  ensureLovdataMeilisearchIndex,
  LOVDATA_MEILI_INDEX_UID,
  upsertLovdataDocuments,
} from '@/lib/lovdata/meilisearch-index';
import { meilisearchDeleteIndex } from '@/lib/meilisearch/client';
import { getServiceSupabase } from '@/lib/supabase';
import { patchLovdataSyncJob } from '@/lib/lovdata/sync-job-state';

const LOVDATA_LIST_URL = 'https://api.lovdata.no/v1/publicData/list';
const LOVDATA_GET_URL = 'https://api.lovdata.no/v1/publicData/get';
const UPSERT_BATCH = 400;

const ARCHIVES = [
  { name: 'gjeldende-lover.tar.bz2', kind: 'lov' as const },
  { name: 'gjeldende-sentrale-forskrifter.tar.bz2', kind: 'forskrift' as const },
];

export type LovdataArchiveMeta = {
  filename: string;
  lastModified: string;
  sizeBytes: string;
};

export function normalizeLovdataApiTimestamp(value: string): string {
  const t = Date.parse(value);
  if (Number.isNaN(t)) return value.trim();
  return new Date(t).toISOString();
}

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
  if (typeof raw !== 'string') return null;
  return normalizeLovdataApiTimestamp(raw);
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
    last_modified: normalizeLovdataApiTimestamp(input.lastModified),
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

export async function collectDocumentFiles(root: string): Promise<string[]> {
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

async function indexArchiveFiles(input: {
  docFiles: string[];
  archiveKind: 'lov' | 'forskrift';
  archiveName: string;
}): Promise<{
  upserted: number;
  sampleUrl: string | null;
}> {
  let batch: LovdataParagraphDoc[] = [];
  let upserted = 0;
  let sampleUrl: string | null = null;

  const flush = async () => {
    if (batch.length === 0) return;
    const res = await upsertLovdataDocuments(batch);
    if (!res.ok || res.count <= 0) {
      throw new Error(res.error ?? `${input.archiveName}: Meilisearch-upsert feilet`);
    }
    upserted += res.count;
    batch = [];
    if (global.gc) global.gc();
  };

  for (let i = 0; i < input.docFiles.length; i += 1) {
    const filePath = input.docFiles[i]!;
    const html = await readFile(filePath, 'utf8');
    const parsed = parseLovdataHtmlDocument(html, input.archiveKind);
    if (!parsed) continue;
    const paragraphs = extractLovdataParagraphs(html, parsed);
    batch.push(...paragraphs);
    if (!sampleUrl && paragraphs[0]?.lovdata_url) sampleUrl = paragraphs[0].lovdata_url;
    if (batch.length >= UPSERT_BATCH) await flush();
    if (i > 0 && i % 250 === 0) {
      await patchLovdataSyncJob({
        progress: {
          phase: 'archive',
          archive: input.archiveName,
          filesProcessed: i + 1,
          filesTotal: input.docFiles.length,
          paragraphsIndexed: upserted + batch.length,
        },
      });
    }
  }
  await flush();
  if (upserted <= 0) {
    throw new Error(`${input.archiveName}: ingen paragrafer indeksert`);
  }
  return { upserted, sampleUrl };
}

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
    const apiModified = normalizeLovdataApiTimestamp(meta.lastModified);
    const stored = await readStoredArchiveModified(archive.name);
    if (!options.force && stored && stored === apiModified) {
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
      let docFiles = await collectDocumentFiles(extractDir);
      const cap = options.maxFilesPerArchive;
      if (typeof cap === 'number' && cap > 0) docFiles = docFiles.slice(0, cap);

      const indexed = await indexArchiveFiles({
        docFiles,
        archiveKind: archive.kind,
        archiveName: archive.name,
      });

      await storeArchiveSyncState({
        archiveName: archive.name,
        lastModified: meta.lastModified,
        documentCount: indexed.upserted,
      });
      totalParagraphs += indexed.upserted;
      results.push({ name: archive.name, skipped: false, documents: indexed.upserted });
      if (!sampleLinkChecked && indexed.sampleUrl) {
        const head = await fetchImpl(indexed.sampleUrl, { method: 'HEAD', cache: 'no-store' });
        if (!head.ok) {
          throw new Error(`Lovdata-lenke ga HTTP ${head.status}: ${indexed.sampleUrl}`);
        }
        sampleLinkChecked = indexed.sampleUrl;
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

/** Full Meilisearch-reindeks uten Supabase `lovdata_index_state` (lokal verifikasjon). */
export async function reindexLovdataArchivesToMeilisearch(options: {
  fetchImpl?: typeof fetch;
  archiveDir?: string;
} = {}): Promise<{ totalParagraphs: number; archives: Array<{ name: string; documents: number }> }> {
  const fetchImpl = options.fetchImpl ?? fetch;
  await meilisearchDeleteIndex(LOVDATA_MEILI_INDEX_UID);
  const ensured = await ensureLovdataMeilisearchIndex();
  if (!ensured.ok) throw new Error(ensured.error ?? 'Meilisearch');

  const results: Array<{ name: string; documents: number }> = [];
  let totalParagraphs = 0;

  for (const archive of ARCHIVES) {
    const workDir = await mkdtemp(join(tmpdir(), 'lovdata-reindex-'));
    const archivePath = join(workDir, archive.name);
    const extractDir = join(workDir, 'extract');
    try {
      const { mkdir } = await import('node:fs/promises');
      await mkdir(extractDir, { recursive: true });
      if (options.archiveDir) {
        const { copyFile } = await import('node:fs/promises');
        await copyFile(join(options.archiveDir, archive.name), archivePath);
      } else {
        await downloadArchive(archive.name, archivePath, fetchImpl);
      }
      await extractTarBz2ToDirectory(archivePath, extractDir);
      const docFiles = await collectDocumentFiles(extractDir);
      const indexed = await indexArchiveFiles({
        docFiles,
        archiveKind: archive.kind,
        archiveName: archive.name,
      });
      totalParagraphs += indexed.upserted;
      results.push({ name: archive.name, documents: indexed.upserted });
    } finally {
      await rm(workDir, { recursive: true, force: true });
    }
  }

  if (totalParagraphs <= 0) throw new Error('Ingen Lovdata-dokumenter ble indeksert');
  return { totalParagraphs, archives: results };
}

export function verifyLovdataSampleUrl(dokid: string): string {
  return lovdataPublicUrl(dokid);
}

/** Parse both archives locally and report stats (no Meilisearch). */
export async function parseAllLovdataArchivesForStats(options: {
  archiveDir?: string;
  fetchImpl?: typeof fetch;
} = {}): Promise<{
  archives: Array<{
    name: string;
    files: number;
    paragraphs: number;
    uniqueIds: number;
    duplicateIds: number;
  }>;
  peakHeapMb: number;
  bilforskriftParagraphs: LovdataParagraphDoc[];
  labelAudit: { paragraphs: number; emptyLabels: number; suspectOrdinalLabels: number };
}> {
  const fetchImpl = options.fetchImpl ?? fetch;
  let peakHeap = 0;
  const track = () => {
    peakHeap = Math.max(peakHeap, process.memoryUsage().heapUsed);
  };

  const archives: Array<{
    name: string;
    files: number;
    paragraphs: number;
    uniqueIds: number;
    duplicateIds: number;
  }> = [];
  const bilforskriftParagraphs: LovdataParagraphDoc[] = [];
  const allParagraphDocs: LovdataParagraphDoc[] = [];

  for (const archive of ARCHIVES) {
    const workDir = await mkdtemp(join(tmpdir(), 'lovdata-parse-'));
    const archivePath = join(workDir, archive.name);
    const extractDir = join(workDir, 'extract');
    try {
      const { mkdir } = await import('node:fs/promises');
      await mkdir(extractDir, { recursive: true });
      if (options.archiveDir) {
        const { copyFile } = await import('node:fs/promises');
        await copyFile(join(options.archiveDir, archive.name), archivePath);
      } else {
        await downloadArchive(archive.name, archivePath, fetchImpl);
      }
      await extractTarBz2ToDirectory(archivePath, extractDir);
      const docFiles = await collectDocumentFiles(extractDir);
      const idSet = new Set<string>();
      let paragraphs = 0;
      let duplicateIds = 0;
      for (const filePath of docFiles) {
        const html = await readFile(filePath, 'utf8');
        const parsed = parseLovdataHtmlDocument(html, archive.kind);
        if (!parsed) continue;
        const extracted = extractLovdataParagraphs(html, parsed);
        for (const doc of extracted) {
          paragraphs += 1;
          if (idSet.has(doc.id)) duplicateIds += 1;
          else idSet.add(doc.id);
          allParagraphDocs.push(doc);
        }
        if (filePath.includes('sf-20220628-1233')) {
          bilforskriftParagraphs.push(...extracted);
        }
        track();
      }
      archives.push({
        name: archive.name,
        files: docFiles.length,
        paragraphs,
        uniqueIds: idSet.size,
        duplicateIds,
      });
    } finally {
      await rm(workDir, { recursive: true, force: true });
    }
  }

  return {
    archives,
    peakHeapMb: Math.round(peakHeap / 1024 / 1024),
    bilforskriftParagraphs,
    labelAudit: auditLovdataParagraphLabels(allParagraphDocs),
  };
}