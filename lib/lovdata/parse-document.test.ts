import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  extractLovdataParagraphs,
  parseLovdataHtmlDocument,
} from '@/lib/lovdata/parse-document';
import { lovdataPublicUrl } from '@/lib/lovdata/meili-document-id';

const fixturePath = join(
  import.meta.dirname,
  'fixtures/nl-19561221-001.sample.xml',
);
const html = readFileSync(fixturePath, 'utf8');

const meta = parseLovdataHtmlDocument(html, 'lov');
assert.ok(meta);
assert.equal(meta?.dokid, 'NL/lov/1956-12-21-1');
assert.equal(meta?.lovdata_url, lovdataPublicUrl('NL/lov/1956-12-21-1'));

const paragraphs = extractLovdataParagraphs(html, meta!);
assert.ok(paragraphs.length >= 1);
const p1 = paragraphs.find((p) => p.paragraph.includes('1') || p.paragraph.includes('§'));
assert.ok(p1);
assert.ok((p1?.excerpt.length ?? 0) > 40);
assert.match(p1!.excerpt, /aldersgrenser|statsansatte/i);

const inlineFixture = `<!DOCTYPE html><body><main class="documentBody" data-lovdata-URL="NL/lov/1956-12-21-1"><h1>Testlov</h1><article class="legalArticle"><h2><span class="legalArticleValue">§ 1</span></h2><article class="legalP">Første ledd.</article><article class="legalP">Andre ledd med mer tekst.</article></article></main></body>`;
const inlineMeta = parseLovdataHtmlDocument(inlineFixture, 'lov');
assert.ok(inlineMeta);
const inlineParas = extractLovdataParagraphs(inlineFixture, inlineMeta!);
assert.equal(inlineParas.length, 1);
assert.match(inlineParas[0]!.excerpt, /Første ledd/);
assert.match(inlineParas[0]!.excerpt, /Andre ledd/);

console.log('lib/lovdata/parse-document.test.ts: ok');