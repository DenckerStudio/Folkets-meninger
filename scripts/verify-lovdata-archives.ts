import { createReadStream, createWriteStream } from 'node:fs';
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
} from '@/lib/lovdata/parse-document';

const LOVDATA_GET_URL = 'https://api.lovdata.no/v1/publicData/get';
const ARCHIVE = 'gjeldende-lover.tar.bz2';
const MAX_FILES = 25;

async function collectXml(root: string): Promise<string[]> {
  const { readdir } = await import('node:fs/promises');
  const files: string[] = [];
  async function walk(dir: string): Promise<void> {
    for (const ent of await readdir(dir, { withFileTypes: true })) {
      const full = join(dir, ent.name);
      if (ent.isDirectory()) await walk(full);
      else if (ent.name.endsWith('.xml')) files.push(full);
    }
  }
  await walk(root);
  return files;
}

async function main(): Promise<void> {
const workDir = await mkdtemp(join(tmpdir(), 'lovdata-verify-'));
const archivePath = join(workDir, ARCHIVE);
const extractDir = join(workDir, 'extract');

const res = await fetch(`${LOVDATA_GET_URL}/${encodeURIComponent(ARCHIVE)}`);
if (!res.ok) throw new Error(`download ${res.status}`);
await pipeline(Readable.fromWeb(res.body as never), createWriteStream(archivePath));
await extractTarBz2ToDirectory(archivePath, extractDir);

const xmlFiles = (await collectXml(extractDir)).slice(0, MAX_FILES);
let paragraphs = 0;
let sampleUrl: string | null = null;
for (const filePath of xmlFiles) {
  const html = await readFile(filePath, 'utf8');
  const meta = parseLovdataHtmlDocument(html, 'lov');
  if (!meta) continue;
  paragraphs += extractLovdataParagraphs(html, meta).length;
  if (!sampleUrl) sampleUrl = lovdataPublicUrl(meta.dokid);
}

let linkStatus: number | null = null;
if (sampleUrl) {
  linkStatus = (await fetch(sampleUrl, { method: 'HEAD' })).status;
}

console.log(
  JSON.stringify(
    {
      archive: ARCHIVE,
      filesSampled: xmlFiles.length,
      paragraphs,
      sampleUrl,
      sampleLinkHttpStatus: linkStatus,
    },
    null,
    2,
  ),
);

await rm(workDir, { recursive: true, force: true });
}

void main();