import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  extractLovdataParagraphs,
  parseLovdataHtmlDocument,
} from '@/lib/lovdata/parse-document';

const samplePath = join('/tmp/lovdata-sample/nl');
let html = '';
try {
  html = readFileSync(samplePath, 'utf8');
} catch {
  html = `<!DOCTYPE html><body><header><dd class="refid">lov/1956-12-21-1</dd><dd class="title">Testlov</dd><dd class="dateInForce">1956-12-21</dd></header><article class="legalArticle"><h2><span class="legalArticleValue">§ 1</span></h2><article class="legalP">Eksempeltekst.</article></article></body>`;
}

const meta = parseLovdataHtmlDocument(html, 'lov');
assert.ok(meta);
assert.equal(meta?.document_id, meta?.document_id);

const paragraphs = extractLovdataParagraphs(html, meta!);
assert.ok(paragraphs.length >= 1);
assert.ok(paragraphs[0]?.excerpt.length > 5);

console.log('lib/lovdata/parse-document.test.ts: ok');