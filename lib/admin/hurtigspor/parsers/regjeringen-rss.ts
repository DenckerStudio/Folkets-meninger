import { parseFeedItems } from '@/lib/admin/hurtigspor/parsers/xml-text';
import type { HurtigsporEventKind, HurtigsporSourceDocument } from '@/lib/admin/hurtigspor/types';

/** Regjeringen.no – pressemeldinger (JD). Dokumentert RSS-format. */
export const REGJERINGEN_JD_PRESS_RSS_URL =
  'https://www.regjeringen.no/no/rss/id/2581966/';

const IKRAFT_RE =
  /\b(trer i kraft|ikrafttredelse|ikraftsetter|gjelder fra)\b[^\d]{0,40}(\d{1,2}\.\s*(?:januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember)\s+\d{4}|\d{4}-\d{2}-\d{2})/i;
const VEDTAK_RE = /\b(vedtak|vedtatt|lov(?:en)? er vedtatt|stortinget har vedtatt)\b/i;
const VOTERING_RE = /\b(votering|avstemning)\b.*\b(vedtatt|forkastet|enkelt)?\b/i;
const LAW_RE = /\b(politiloven|lov\s+om\s+[^.]{3,80}|endringslov)\b/i;
const SAK_ID_RE = /\bsak\s*(?:nr\.?|ID)?\s*(\d{5,8})\b/i;

const SKIP_RE =
  /\b(høring|høringsnotat|innspill|debatt|kommentar|kronikk|mening|statsbudsjett\s+presentasjon)\b/i;

export function classifyRegjeringenPressText(
  title: string,
  body: string,
): HurtigsporEventKind | null {
  const combined = `${title}\n${body}`;
  if (SKIP_RE.test(combined)) return null;
  if (IKRAFT_RE.test(combined)) return 'lov_ikrafttredelse';
  if (VEDTAK_RE.test(combined) && LAW_RE.test(combined)) return 'lov_vedtatt';
  if (VOTERING_RE.test(combined)) return 'ferdig_votering';
  return null;
}

export function parseRegjeringenRssXml(
  xml: string,
  detectedAtIso: string,
): HurtigsporSourceDocument[] {
  const items = parseFeedItems(xml);
  const out: HurtigsporSourceDocument[] = [];
  for (const item of items) {
    const bodyText = [item.title, item.description].filter(Boolean).join('\n\n');
    const eventKind = classifyRegjeringenPressText(item.title, item.description);
    if (!eventKind) continue;
    out.push(buildRegjeringenSourceDocument({
      title: item.title,
      sourceUrl: item.link,
      bodyText,
      publishedAtIso: normalizePubDate(item.pubDate),
      detectedAtIso,
      eventKind,
    }));
  }
  return out;
}

export function buildRegjeringenSourceDocument(input: {
  title: string;
  sourceUrl: string;
  bodyText: string;
  publishedAtIso: string | null;
  detectedAtIso: string;
  eventKind: HurtigsporEventKind;
}): HurtigsporSourceDocument {
  const facts = extractFactsFromSourceText(input.bodyText, input.eventKind);
  return {
    schema: 'fm-hurtigspor-source-v1',
    sourceKind: 'regjeringen_rss',
    sourceUrl: input.sourceUrl,
    title: input.title.trim(),
    bodyText: input.bodyText.trim(),
    publishedAtIso: input.publishedAtIso,
    detectedAtIso: input.detectedAtIso,
    eventKind: input.eventKind,
    facts,
  };
}

export function extractFactsFromSourceText(
  bodyText: string,
  eventKind: HurtigsporEventKind,
): HurtigsporSourceDocument['facts'] {
  const ikraftDato = extractIkraftDato(bodyText);
  const lawRef = extractLawRef(bodyText);
  const sakId = bodyText.match(SAK_ID_RE)?.[1] ?? null;
  let actor: HurtigsporSourceDocument['facts']['actor'] = 'ukjent';
  if (/\bstortinget\b/i.test(bodyText)) actor = 'stortinget';
  else if (/\b(regjeringen|departementet|justis- og beredskapsdepartementet)\b/i.test(bodyText)) {
    actor = 'regjering';
  } else if (/\bdirektoratet\b/i.test(bodyText)) actor = 'direktorat';

  let voteResult: string | null = null;
  if (eventKind === 'ferdig_votering') {
    const resultLine = bodyText.match(/(?:vedtatt|forkastet|enstemmig)[^.]{0,80}\./i)?.[0];
    voteResult = resultLine?.trim() ?? null;
  }

  return {
    ikraftDato,
    actor,
    voteResult,
    lawRef,
    stortingSakId: sakId,
  };
}

function extractIkraftDato(text: string): string | null {
  const nb = text.match(
    /\b(\d{1,2}\.\s*(?:januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember)\s+20\d{2})\b/i,
  )?.[1];
  if (nb) return nb.trim();
  const iso = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/)?.[1];
  return iso ?? null;
}

function extractLawRef(text: string): string | null {
  const m = text.match(LAW_RE)?.[0];
  return m?.trim() ?? null;
}

function normalizePubDate(value: string | null): string | null {
  if (!value) return null;
  const t = Date.parse(value);
  if (!Number.isFinite(t)) return null;
  return new Date(t).toISOString();
}