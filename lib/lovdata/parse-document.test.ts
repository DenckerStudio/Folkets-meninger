import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  extractLegalArticleLabel,
  extractLovdataParagraphs,
  formatParagraphDisplayLabel,
  isSuspectOrdinalParagraphLabel,
  parseLovdataHtmlDocument,
} from '@/lib/lovdata/parse-document';
import { lovdataParagraphPublicUrl, lovdataPublicUrl } from '@/lib/lovdata/meili-document-id';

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
assert.equal(p1!.paragraph, '§1');
assert.ok(
  p1!.lovdata_url.includes('NL/lov/1956-12-21-1/'),
  'paragraph link should target data-lovdata-URL path',
);

const inlineFixture = `<!DOCTYPE html><body><main class="documentBody" data-lovdata-URL="NL/lov/1956-12-21-1"><h1>Testlov</h1><article class="legalArticle"><h2><span class="legalArticleValue">§ 1</span></h2><article class="legalP">Første ledd.</article><article class="legalP">Andre ledd med mer tekst.</article></article></main></body>`;
const inlineMeta = parseLovdataHtmlDocument(inlineFixture, 'lov');
assert.ok(inlineMeta);
const inlineParas = extractLovdataParagraphs(inlineFixture, inlineMeta!);
assert.equal(inlineParas.length, 1);
assert.match(inlineParas[0]!.excerpt, /Første ledd/);
assert.match(inlineParas[0]!.excerpt, /Andre ledd/);
assert.equal(inlineParas[0]!.paragraph, '§ 1');

const attributedBlock = `<article class="legalArticle" data-name="§ 8-1"><h2 class="legalArticleHeader"><span class="legalArticleValue" data-legalArea="24.04.04">§ 8-1</span> Sykepenger</h2><article class="legalP">Sykepenger ytes når …</article></article>`;
const attributedOpen = `<article class="legalArticle" data-name="§ 8-1" data-lovdata-URL="NL/lov/1997-02-28-19/§ 8-1">`;
const label = extractLegalArticleLabel(attributedOpen, attributedBlock);
assert.equal(label, '§ 8-1');
assert.ok(!isSuspectOrdinalParagraphLabel('§ 8-1'));
assert.ok(isSuspectOrdinalParagraphLabel('§5199'));
assert.ok(!isSuspectOrdinalParagraphLabel('§100'));
assert.ok(!isSuspectOrdinalParagraphLabel('§87'));
assert.ok(!isSuspectOrdinalParagraphLabel('§1'));
assert.ok(!isSuspectOrdinalParagraphLabel('§ 1'));

const letterParaBlock = `<article class="legalArticle" data-name="§1a"><h2 class="legalArticleHeader"><span class="legalArticleValue">§ 1a</span> Tillegg om plikter</h2><article class="legalP">Tekst.</article></article>`;
const letterOpen = `<article class="legalArticle" data-name="§1a">`;
assert.equal(extractLegalArticleLabel(letterOpen, letterParaBlock), '§1a');
assert.equal(formatParagraphDisplayLabel('§1a', letterParaBlock), '§ 1a');
const gdprBlock = `<article class="legalArticle" data-name="gdpr/a8"><h2 class="legalArticleHeader"><span class="legalArticleValue">Artikkel 8</span> Barn og samtykke</h2><article class="legalP">Barn …</article></article>`;
assert.equal(formatParagraphDisplayLabel('gdpr/a8', gdprBlock), 'Artikkel 8');

const headingSeparatorFixture = `<!DOCTYPE html><body><dl><dd class="title">Testlov</dd></dl><main class="documentBody" data-lovdata-URL="NL/lov/2000-01-01-1"><article class="legalArticle" data-name="§ 1"><h2 class="legalArticleHeader"><span class="legalArticleValue">§ 1</span>. Tillatelse</h2><article class="legalP">Tekst.</article></article><article class="legalArticle" data-name="§ 2"><h2 class="legalArticleHeader"><span class="legalArticleValue">§ 2</span>.</h2><article class="legalP">Annet.</article></article></main></body>`;
const headingMeta = parseLovdataHtmlDocument(headingSeparatorFixture, 'lov');
assert.ok(headingMeta);
const headingParas = extractLovdataParagraphs(headingSeparatorFixture, headingMeta!);
const tillatelse = headingParas.find((p) => p.paragraph.includes('1'));
const bareDot = headingParas.find((p) => p.paragraph.includes('2'));
assert.equal(tillatelse?.paragraph_heading, 'Tillatelse');
assert.equal(bareDot?.paragraph_heading, '');

assert.equal(
  lovdataParagraphPublicUrl('NL/lov/1997-02-28-19', '§ 8-1', 'NL/lov/1997-02-28-19/§ 8-1'),
  'https://lovdata.no/dokument/NL/lov/1997-02-28-19/§ 8-1',
);

console.log('lib/lovdata/parse-document.test.ts: ok');