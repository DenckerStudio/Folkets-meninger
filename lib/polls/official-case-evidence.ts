/**
 * Review-only source adapter shared by future poll and editorial candidate flows.
 * No production consumer, storage, AI, publication, or voting side effect.
 *
 * Only the official case export is contacted, with a previously enumerated
 * case ID. The official Stortinget documentation distinguishes case identity,
 * committee treatment, final treatment and related publications. It does not
 * specify a publication date for a case export. Do not turn response/update
 * dates into publication timestamps.
 */
import { draftEvidenceSha256, type DraftEvidenceSource } from './draft-evidence-contract';

const ISSUE_ID = /^[1-9]\d{0,11}$/u;
const EXPORT_ID = /^[a-z0-9][a-z0-9-]{0,127}$/u;
const MAX_BYTES = 256 * 1024;
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const TIMEOUT_MS = 8_000;

type PublicationRef = {
  /** A recorded reference, not a verified document or citation. */
  exportId: string | null;
  title: string;
  type: number | string;
};
type CaseSnapshot = {
  ok: true;
  source: DraftEvidenceSource;
  rawStatus: number;
  finalTreatment: boolean;
  publicationReferences: PublicationRef[];
};
type ErrorCode = 'INVALID_CASE_ID' | 'SOURCE_UNAVAILABLE' | 'INVALID_RESPONSE' |
  'RESPONSE_TOO_LARGE' | 'CASE_MISMATCH' | 'INVALID_CASE_METADATA' | 'INVALID_CLOCK';
type Failure = { ok: false; code: ErrorCode };
const fail = (code: ErrorCode): Failure => ({ ok: false, code });

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
}
function cleanText(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= max &&
    value.trim() === value && !/[\u0000-\u001f\u007f]/u.test(value);
}
function readRefs(value: unknown): PublicationRef[] | null {
  if (!Array.isArray(value) || value.length > 100) return null;
  const result: PublicationRef[] = [];
  const ids = new Set<string>();
  for (const item of value) {
    const ref = record(item);
    if (!ref || !cleanText(ref.lenke_tekst, 512) ||
      !(typeof ref.type === 'number' && Number.isSafeInteger(ref.type) && ref.type >= 0 ||
      cleanText(ref.type, 40))) return null;
    const exportId = ref.eksport_id;
    if (exportId !== null && (typeof exportId !== 'string' || !EXPORT_ID.test(exportId) || ids.has(exportId))) {
      return null;
    }
    if (typeof exportId === 'string') ids.add(exportId);
    result.push({ exportId, title: ref.lenke_tekst, type: ref.type });
  }
  return result;
}

async function boundedJson(response: Response): Promise<{ ok: true; value: unknown } | Failure> {
  const size = response.headers.get('content-length');
  if (size !== null && (!/^\d+$/u.test(size) || Number(size) > MAX_BYTES)) {
    await response.body?.cancel().catch(() => {});
    return fail('RESPONSE_TOO_LARGE');
  }
  if (!response.body) return fail('INVALID_RESPONSE');
  const reader = response.body.getReader();
  try {
    const pieces: Uint8Array[] = [];
    let bytes = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BYTES) {
        await reader.cancel().catch(() => {});
        return fail('RESPONSE_TOO_LARGE');
      }
      pieces.push(value);
    }
    const joined = new Uint8Array(bytes);
    let offset = 0;
    for (const piece of pieces) {
      joined.set(piece, offset);
      offset += piece.byteLength;
    }
    return { ok: true, value: JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(joined)) as unknown };
  } catch {
    return fail('INVALID_RESPONSE');
  } finally {
    reader.releaseLock();
  }
}

/**
 * Caller must choose the ID from a verified official case list, not an arbitrary
 * generated ID. The adapter never follows publication links or accepts model-
 * supplied URLs. A successful result is verified only for scope/identity, not
 * for arguments or substantive political claims.
 */
export async function fetchOfficialCaseEvidence(
  issueId: string,
  deps: { fetch?: typeof fetch; now?: () => Date } = {},
): Promise<CaseSnapshot | Failure> {
  if (typeof issueId !== 'string' || !ISSUE_ID.test(issueId)) return fail('INVALID_CASE_ID');
  const href = `https://data.stortinget.no/eksport/sak?sakid=${issueId}&format=json`;
  let response: Response;
  try {
    response = await (deps.fetch ?? fetch)(href, {
      method: 'GET', redirect: 'error', cache: 'no-store',
      headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return fail('SOURCE_UNAVAILABLE');
  }
  if (!response.ok || response.status !== 200 ||
      response.redirected || response.url !== href ||
      response.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
    await response.body?.cancel().catch(() => {});
    return fail('INVALID_RESPONSE');
  }
  const raw = await boundedJson(response);
  if (!raw.ok) return raw;
  const obj = record(raw.value);
  if (!obj) return fail('INVALID_RESPONSE');
  if (typeof obj.id !== 'number' || !Number.isSafeInteger(obj.id) || String(obj.id) !== issueId) {
    return fail('CASE_MISMATCH');
  }
  if (!cleanText(obj.tittel, 2_000) || obj.tittel.length < 12 ||
      typeof obj.status !== 'number' || !Number.isInteger(obj.status) || obj.status < 0 || obj.status > 5 ||
      typeof obj.ferdigbehandlet !== 'boolean') return fail('INVALID_CASE_METADATA');
  const refs = readRefs(obj.publikasjon_referanse_liste);
  if (!refs) return fail('INVALID_CASE_METADATA');

  const lines = [`Tittel: ${obj.tittel}`];
  // Scope only. No conclusions from innstillingstekst/vedtakstekst, and no raw
  // numeric status rendered as a claim about adoption or final treatment.
  for (const [key, label] of [['korttittel', 'Korttittel'], ['henvisning', 'Henvisning']] as const) {
    const value = obj[key];
    if (value === null || value === undefined || value === '') continue;
    if (!cleanText(value, 2_000)) return fail('INVALID_CASE_METADATA');
    if (key === 'korttittel' && value === obj.tittel) continue;
    lines.push(`${label}: ${value}`);
  }
  const canonicalText = lines.join('\n');
  const clock = (deps.now ?? (() => new Date()))();
  const ms = clock.getTime();
  if (!Number.isFinite(ms) || !Number.isFinite(new Date(ms + MAX_AGE_MS).getTime())) return fail('INVALID_CLOCK');
  const retrievedAt = clock.toISOString();
  return {
    ok: true,
    source: {
      id: `stortinget-case:${issueId}`,
      issueId, kind: 'official_case', sourceIdentity: issueId, title: `Stortingets sak ${issueId}`,
      publisher: 'Stortinget', url: href, status: 'case',
      publishedAt: null, retrievedAt, verifiedAt: retrievedAt,
      validUntil: new Date(ms + MAX_AGE_MS).toISOString(),
      canonicalText, sha256: draftEvidenceSha256(canonicalText),
      verification: 'verified', relation: 'exact_case_verified',
    },
    rawStatus: obj.status, finalTreatment: obj.ferdigbehandlet,
    publicationReferences: refs,
  };
}
