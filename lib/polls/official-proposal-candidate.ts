/**
 * Review-only proposal candidate from exact official case + publication index +
 * complete HTML export. This is not a DraftEvidenceSource or publication gate.
 * Returned text is untrusted source content; an editor must verify claims,
 * relevance and status independently. No inference, writes or scheduling.
 */
import { DOMParser } from 'linkedom';
import { fetchOfficialCaseEvidence } from './official-case-evidence';
import { draftEvidenceSha256 } from './draft-evidence-contract';

const HOST = 'https://data.stortinget.no';
const MAX_INDEX_BYTES = 1024 * 1024;
const MAX_DOCUMENT_BYTES = 1024 * 1024;
const MAX_TEXT = 250_000;
const TIMEOUT_MS = 8_000;
const SENTINEL = -62135596800000;
const YEAR = /^(20\d{2})-(20\d{2})$/u;
const EXPORT = /^dok8-\d{6}-\d{1,4}[sl]$/u;
type FailureCode = 'INVALID_INPUT' | 'CASE_UNAVAILABLE' | 'REFERENCE_NOT_VERIFIED' |
  'INDEX_UNAVAILABLE' | 'INDEX_MISMATCH' | 'INVALID_DATE_METADATA' |
  'DOCUMENT_UNAVAILABLE' | 'DOCUMENT_MISMATCH' | 'UNSUPPORTED_CONTENT';
type Failure = { ok: false; code: FailureCode };
const fail = (code: FailureCode): Failure => ({ ok: false, code });
type ProposalCandidate = {
  ok: true;
  reviewRequired: true;
  issueId: string;
  session: string;
  exportId: string;
  title: string;
  caseUrl: string;
  caseScopeSha256: string;
  /** Preserve official case state; never infer the document's adoption status. */
  rawCaseStatus: number;
  caseFinalTreatment: boolean;
  indexUrl: string;
  documentUrl: string;
  /** Document's declared calendar date, not an inferred publication instant. */
  documentDate: string | null;
  /** Index date of availability OR last update; never original publication. */
  availableOrUpdatedAt: string | null;
  publishedAt: null;
  retrievedAt: string;
  validUntil: string;
  canonicalText: string;
  sha256: string;
};
type ClockDeps = { fetch?: typeof fetch; now?: () => Date };
function obj(v: unknown): Record<string, unknown> | null {
  return v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : null;
}
function validTitle(v: unknown): v is string {
  return typeof v === 'string' && v.length >= 8 && v.length <= 512 &&
    v.trim() === v && !/[\u0000-\u001F\u007F]/u.test(v);
}
function typography(s: string): string {
  return s.replace(/\u2013/gu, '-').replace(/\u00a0/gu, ' ').trim();
}
/** Strict documented JSON date encoding; missing and year-one sentinel are unknown. */
function dateMetadata(v: unknown, nowMs: number): { instant: string; date: string } | null | false {
  if (v === null || v === undefined) return null;
  if (typeof v !== 'string') return false;
  const match = /^\/Date\((-?\d{1,15})([+-])?(\d{2})?(\d{2})?\)\/$/u.exec(v);
  if (!match) return false;
  const ms = Number(match[1]);
  if (ms === SENTINEL && !match[2] && !match[3] && !match[4]) return null;
  if (!Number.isSafeInteger(ms) || ms <= 0 || ms > nowMs ||
      Boolean(match[2]) !== Boolean(match[3] && match[4])) return false;
  const h = Number(match[3] ?? 0), m = Number(match[4] ?? 0);
  if (h > 14 || m > 59 || h === 14 && m !== 0) return false;
  const offset = (h * 60 + m) * 60_000 * (match[2] === '-' ? -1 : 1);
  const actual = new Date(ms), local = new Date(ms + offset);
  if (!Number.isFinite(actual.getTime()) || !Number.isFinite(local.getTime())) return false;
  return { instant: actual.toISOString(), date: local.toISOString().slice(0, 10) };
}
async function bounded(
  url: string, mediaType: 'application/json' | 'text/html', maxBytes: number, fetcher: typeof fetch,
): Promise<string | null> {
  try {
    const r = await fetcher(url, {
      method: 'GET', redirect: 'error', cache: 'no-store', credentials: 'omit',
      headers: { Accept: mediaType }, signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const size = r.headers.get('content-length');
    if (r.status !== 200 || r.redirected || r.url !== url ||
        r.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() !== mediaType ||
        size !== null && (!/^\d+$/u.test(size) || Number(size) > maxBytes) || !r.body) {
      await r.body?.cancel().catch(() => {});
      return null;
    }
    const reader = r.body.getReader();
    try {
      const chunks: Uint8Array[] = [];
      let n = 0;
      while (true) {
        const result = await reader.read();
        if (result.done) break;
        n += result.value.byteLength;
        if (n > maxBytes) { await reader.cancel().catch(() => {}); return null; }
        chunks.push(result.value);
      }
      return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
    } finally { reader.releaseLock(); }
  } catch { return null; }
}
const BLOCK = new Set(['DIV','P','LI','OL','UL','H1','H2','H3','H4','H5','H6','TABLE','TR','SECTION','ARTICLE','BLOCKQUOTE','BR','HR']);
function documentText(markup: string, title: string): string | Failure {
  let d: Document;
  try { d = new DOMParser().parseFromString(markup, 'text/html') as unknown as Document; }
  catch { return fail('UNSUPPORTED_CONTENT'); }
  if (d.querySelectorAll('html.krnl.strtngt').length !== 1 ||
      d.querySelectorAll('head title').length !== 1 || d.querySelectorAll('body').length !== 1 ||
      d.querySelector('head title')?.textContent?.trim() !== title ||
      d.querySelectorAll('meta[name="strtngt_dokument_status"]').length !== 1 ||
      d.querySelector('meta[name="strtngt_dokument_status"]')?.getAttribute('content') !== 'komplett' ||
      d.querySelectorAll('.strtngt_startseksjon .strtngt_kildedok').length !== 1 ||
      typography(d.querySelector('.strtngt_startseksjon .strtngt_kildedok')?.textContent ?? '') !== typography(title)) {
    return fail('DOCUMENT_MISMATCH');
  }
  if (d.querySelector('script, iframe, frame, form, object, embed, svg, math, template, style, link, [hidden], [aria-hidden="true"], [style], [src], [srcset], meta[http-equiv]')) {
    return fail('UNSUPPORTED_CONTENT');
  }
  // Text only, deterministic block / row / cell boundaries. No raw HTML,
  // network access, recursive references, attribute values, or active content.
  const pieces: string[] = [];
  const stack: { node: Node; exit?: true }[] = [{ node: d.body }];
  let count = 0, chars = 0;
  while (stack.length) {
    const item = stack.pop()!;
    if (++count > 150_000) return fail('UNSUPPORTED_CONTENT');
    const name = item.node.nodeName.toUpperCase();
    if (item.exit) {
      if (BLOCK.has(name)) pieces.push('\n');
      if (name === 'TD' || name === 'TH') pieces.push('\t');
      continue;
    }
    if (item.node.nodeType === 3) {
      const s = (item.node.nodeValue ?? '').replace(/[\t\r\n\u00a0 ]+/gu, ' ');
      chars += s.length;
      if (chars > MAX_TEXT) return fail('UNSUPPORTED_CONTENT');
      pieces.push(s);
      continue;
    }
    if (item.node.nodeType !== 1) continue;
    if (BLOCK.has(name)) pieces.push('\n');
    if (Array.from((item.node as Element).attributes).some(a => /^on/iu.test(a.name))) {
      return fail('UNSUPPORTED_CONTENT');
    }
    stack.push({ node: item.node, exit: true });
    const children = Array.from(item.node.childNodes);
    for (let i = children.length - 1; i >= 0; i--) stack.push({ node: children[i] });
  }
  const text = pieces.join('').split('\n').map(x => x.trim()).filter(Boolean).join('\n').trim();
  if (text.length < 100 || text.length > MAX_TEXT || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u.test(text)) {
    return fail('UNSUPPORTED_CONTENT');
  }
  return text;
}
/** The caller chooses an enumerated official case ID, session and explicit reference ID.
 * The title and exact document membership are independently fetched; never guessed.
 */
export async function fetchOfficialProposalCandidate(
  issueId: string, session: string, exportId: string, deps: ClockDeps = {},
): Promise<ProposalCandidate | Failure> {
  const match = YEAR.exec(session);
  if (!/^[1-9]\d{0,11}$/u.test(issueId) || !match || Number(match[2]) !== Number(match[1]) + 1 ||
      !EXPORT.test(exportId) || !exportId.startsWith('dok8-' + match[1] + match[2].slice(2) + '-')) return fail('INVALID_INPUT');
  const fetcher = deps.fetch ?? fetch;
  const source = await fetchOfficialCaseEvidence(issueId, deps);
  if (!source.ok) return fail('CASE_UNAVAILABLE');
  const refs = source.publicationReferences.filter(r => r.exportId === exportId);
  if (refs.length !== 1 || !(refs[0].type === 2 || refs[0].type === 'dok8') ||
      !validTitle(refs[0].title) || !/^Dokument 8:/u.test(refs[0].title) ||
      !typography(refs[0].title).endsWith('(' + session + ')')) return fail('REFERENCE_NOT_VERIFIED');
  const title = refs[0].title;
  const indexUrl = HOST + '/eksport/publikasjoner?publikasjontype=dok8&sesjonid=' + session + '&format=json';
  const rawIndex = await bounded(indexUrl, 'application/json', MAX_INDEX_BYTES, fetcher);
  if (!rawIndex) return fail('INDEX_UNAVAILABLE');
  let index: Record<string, unknown> | null;
  try { index = obj(JSON.parse(rawIndex)); } catch { return fail('INDEX_MISMATCH'); }
  if (!index || index.sesjon_id !== session || !Array.isArray(index.publikasjoner_liste) ||
      index.publikasjoner_liste.length > 5000) return fail('INDEX_MISMATCH');
  const indexed = index.publikasjoner_liste.map(obj).filter(r => r?.id === exportId);
  if (indexed.length !== 1 || !indexed[0] || indexed[0].type !== 2 ||
      indexed[0].tittel !== title || !Array.isArray(indexed[0].publikasjonformat_liste) ||
      !indexed[0].publikasjonformat_liste.includes('HTML')) return fail('INDEX_MISMATCH');
  const documentUrl = HOST + '/eksport/publikasjon?publikasjonid=' + exportId + '&format=html';
  const html = await bounded(documentUrl, 'text/html', MAX_DOCUMENT_BYTES, fetcher);
  if (!html) return fail('DOCUMENT_UNAVAILABLE');
  const text = documentText(html, title);
  if (typeof text !== 'string') return text;
  const retrievedAt = (deps.now ?? (() => new Date()))().getTime();
  if (!Number.isFinite(retrievedAt) || retrievedAt < Date.parse(source.source.retrievedAt) ||
      retrievedAt >= Date.parse(source.source.validUntil)) return fail('INVALID_DATE_METADATA');
  const declared = dateMetadata(indexed[0].dato, retrievedAt);
  const available = dateMetadata(indexed[0].tilgjengelig_dato, retrievedAt);
  if (declared === false || available === false) return fail('INVALID_DATE_METADATA');
  return {
    ok: true, reviewRequired: true, issueId, session, exportId, title,
    caseUrl: source.source.url, caseScopeSha256: source.source.sha256,
    rawCaseStatus: source.rawStatus, caseFinalTreatment: source.finalTreatment,
    indexUrl, documentUrl, publishedAt: null, documentDate: declared?.date ?? null,
    availableOrUpdatedAt: available?.instant ?? null,
    retrievedAt: new Date(retrievedAt).toISOString(), validUntil: source.source.validUntil,
    canonicalText: text, sha256: draftEvidenceSha256(text),
  };
}
