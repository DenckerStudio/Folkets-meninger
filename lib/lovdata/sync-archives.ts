import { createWriteStream } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { extractTarBz2ToDirectory } from '@/lib/lovdata/extract-tar-bz2';
import { lovdataPublicUrl } from '@/lib/lovdata/meili-document-id';
import {
  auditLovdataParagraphHeadings,
  auditLovdataParagraphLabels,
  extractLovdataParagraphs,
  parseLovdataHtmlDocument,
  type LovdataParagraphDoc,
} from '@/lib/lovdata/parse-document';
import {
  discardLovdataStagingIndex,
  ensureLovdataMeilisearchIndex,
  ensureLovdataMeilisearchIndexFor,
  LOVDATA_MEILI_STAGING_UID,
  swapLovdataStagingToLive,
  upsertLovdataDocuments,
} from '@/lib/lovdata/meilisearch-index';
import { getServiceSupabase } from '@/lib/supabase';
import { LOVDATA_INDEX_SCHEMA_VERSION } from '@/lib/lovdata/index-schema-version';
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

async function readStoredArchiveState(archiveName: string): Promise<{
  lastModified: string;
  indexSchemaVersion: string | null;
} | null> {
  const supabase = getServiceSupabase();
  const { data } = await supabase
    .from('lovdata_index_state')
    .select('last_modified, index_schema_version')
    .eq('archive_name', archiveName)
    .maybeSingle();
  const raw = data?.last_modified;
  if (typeof raw !== 'string') return null;
  const schemaRaw = data?.index_schema_version;
  return {
    lastModified: normalizeLovdataApiTimestamp(raw),
    indexSchemaVersion: typeof schemaRaw === 'string' ? schemaRaw : null,
  };
}

export { LOVDATA_INDEX_SCHEMA_VERSION };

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
    index_schema_version: LOVDATA_INDEX_SCHEMA_VERSION,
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
  indexUid: string;
}): Promise<{
  upserted: number;
  sampleUrl: string | null;
}> {
  let batch: LovdataParagraphDoc[] = [];
  let upserted = 0;
  let sampleUrl: string | null = null;

  const flush = async () => {
    if (batch.length === 0) return;
    const res = await upsertLovdataDocuments(batch, input.indexUid);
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

async function prepareLovdataStagingIndex(): Promise<void> {
  const live = await ensureLovdataMeilisearchIndex();
  if (!live.ok) throw new Error(live.error ?? 'Meilisearch live-indeks');
  try {
    await discardLovdataStagingIndex();
  } catch {
    /* ignore */
  }
  const staging = await ensureLovdataMeilisearchIndexFor(LOVDATA_MEILI_STAGING_UID);
  if (!staging.ok) throw new Error(staging.error ?? 'Meilisearch staging-indeks');
}

async function indexAllArchivesIntoStaging(input: {
  fetchImpl: typeof fetch;
  maxFilesPerArchive?: number;
  archiveDir?: string;
}): Promise<{
  archives: Array<{ name: string; documents: number }>;
  totalParagraphs: number;
  sampleLinkChecked: string | null;
}> {
  const results: Array<{ name: string; documents: number }> = [];
  let totalParagraphs = 0;
  let sampleLinkChecked: string | null = null;

  for (const archive of ARCHIVES) {
    await patchLovdataSyncJob({ progress: { phase: 'archive', archive: archive.name } });

    const workDir = await mkdtemp(join(tmpdir(), 'lovdata-staging-'));
    const archivePath = join(workDir, archive.name);
    const extractDir = join(workDir, 'extract');
    try {
      const { mkdir } = await import('node:fs/promises');
      await mkdir(extractDir, { recursive: true });
      if (input.archiveDir) {
        const { copyFile } = await import('node:fs/promises');
        await copyFile(join(input.archiveDir, archive.name), archivePath);
      } else {
        await downloadArchive(archive.name, archivePath, input.fetchImpl);
      }
      await extractTarBz2ToDirectory(archivePath, extractDir);
      let docFiles = await collectDocumentFiles(extractDir);
      const cap = input.maxFilesPerArchive;
      if (typeof cap === 'number' && cap > 0) docFiles = docFiles.slice(0, cap);

      const indexed = await indexArchiveFiles({
        docFiles,
        archiveKind: archive.kind,
        archiveName: archive.name,
        indexUid: LOVDATA_MEILI_STAGING_UID,
      });
      totalParagraphs += indexed.upserted;
      results.push({ name: archive.name, documents: indexed.upserted });
      if (!sampleLinkChecked && indexed.sampleUrl) sampleLinkChecked = indexed.sampleUrl;
    } finally {
      await rm(workDir, { recursive: true, force: true });
    }
  }

  if (totalParagraphs <= 0) {
    throw new Error('Ingen Lovdata-dokumenter ble indeksert i staging');
  }

  const swapped = await swapLovdataStagingToLive();
  if (!swapped.ok) throw new Error(swapped.error ?? 'swap-indexes feilet');

  return { archives: results, totalParagraphs, sampleLinkChecked };
}

export async function syncLovdataArchives(options: {
  force?: boolean;
  fetchImpl?: typeof fetch;
  maxFilesPerArchive?: number;
}): Promise<LovdataSyncResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const list = await fetchLovdataArchiveList(fetchImpl);
  let needsFullRebuild = Boolean(options.force);
  const archiveMeta = new Map<string, LovdataArchiveMeta>();

  for (const archive of ARCHIVES) {
    const meta = list.find((row) => row.filename === archive.name);
    if (!meta?.lastModified) continue;
    archiveMeta.set(archive.name, meta);
    const apiModified = normalizeLovdataApiTimestamp(meta.lastModified);
    const stored = await readStoredArchiveState(archive.name);
    if (!stored || stored.lastModified !== apiModified) needsFullRebuild = true;
    if (!stored || stored.indexSchemaVersion !== LOVDATA_INDEX_SCHEMA_VERSION) {
      needsFullRebuild = true;
    }
  }

  if (!needsFullRebuild) {
    return {
      ok: true,
      archives: ARCHIVES.map((a) => ({ name: a.name, skipped: true, documents: 0 })),
      totalParagraphs: 0,
      sampleLinkChecked: null,
    };
  }

  await prepareLovdataStagingIndex();
  let sampleLinkChecked: string | null = null;
  let built: Awaited<ReturnType<typeof indexAllArchivesIntoStaging>>;
  try {
    built = await indexAllArchivesIntoStaging({
      fetchImpl,
      maxFilesPerArchive: options.maxFilesPerArchive,
    });
    sampleLinkChecked = built.sampleLinkChecked;
    if (sampleLinkChecked) {
      const head = await fetchImpl(sampleLinkChecked, { method: 'HEAD', cache: 'no-store' });
      if (!head.ok) {
        throw new Error(`Lovdata-lenke ga HTTP ${head.status}: ${sampleLinkChecked}`);
      }
    }
  } catch (error) {
    try {
      await discardLovdataStagingIndex();
    } catch {
      /* ignore */
    }
    throw error;
  }

  for (const archive of ARCHIVES) {
    const meta = archiveMeta.get(archive.name);
    if (!meta?.lastModified) continue;
    const row = built.archives.find((r) => r.name === archive.name);
    await storeArchiveSyncState({
      archiveName: archive.name,
      lastModified: meta.lastModified,
      documentCount: row?.documents ?? built.totalParagraphs,
    });
  }

  return {
    ok: true,
    archives: built.archives.map((row) => ({ name: row.name, skipped: false, documents: row.documents })),
    totalParagraphs: built.totalParagraphs,
    sampleLinkChecked,
  };
}

/** Full Meilisearch-reindeks uten Supabase `lovdata_index_state` (lokal verifikasjon). */
export async function reindexLovdataArchivesToMeilisearch(options: {
  fetchImpl?: typeof fetch;
  archiveDir?: string;
} = {}): Promise<{ totalParagraphs: number; archives: Array<{ name: string; documents: number }> }> {
  const fetchImpl = options.fetchImpl ?? fetch;
  await prepareLovdataStagingIndex();
  try {
    const built = await indexAllArchivesIntoStaging({
      fetchImpl,
      archiveDir: options.archiveDir,
    });
    return { totalParagraphs: built.totalParagraphs, archives: built.archives };
  } catch (error) {
    try {
      await discardLovdataStagingIndex();
    } catch {
      /* ignore */
    }
    throw error;
  }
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
  headingAudit: {
    paragraphs: number;
    nonemptyHeadings: number;
    leadingPunctuationHeadings: number;
    dotOnlyHeadings: number;
  };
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
    headingAudit: auditLovdataParagraphHeadings(allParagraphDocs),
  };
}