import { stortingetRowToSourceDocument } from '@/lib/admin/hurtigspor/parsers/stortinget-feed';
import { stortingetPublicSakUrl } from '@/lib/admin/hurtigspor/stortinget-public-url';
import type { HurtigsporSourceDocument, HurtigsporSourceKind } from '@/lib/admin/hurtigspor/types';
import { getSakDetailForVerification } from '@/lib/stortinget';
import { fetchSakerForSessionVerification } from '@/lib/blog/post-update-stortinget-saker-fetch';
import {
  fetchSakVoteringerForVerification,
  isLawWholeVotering,
} from '@/lib/stortinget-voteringer';
import { STORTINGET_LATEST_SESSION_ID } from '@/lib/stortinget-config';
import type { SakVotering } from '@/lib/alignment/types';

const BUDGET_OR_RAMME_RE = /\b(statsbudsjett|rammeområde|innst\.\s*\d+\s+s)\b/i;

export type StortingetPollDeps = {
  fetchImpl?: typeof fetch;
  sessionId?: string;
};

function resolveStortingetSessionId(override?: string): string {
  return (
    override?.trim() ||
    process.env.STORTINGET_SESSION_ID?.trim() ||
    process.env.STORTINGET_LATEST_SESSION_ID?.trim() ||
    STORTINGET_LATEST_SESSION_ID
  );
}

function sakIdNumber(sakId: string): number {
  const n = Number.parseInt(sakId, 10);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Leser ferdigbehandlede lovsaker direkte fra data.stortinget.no (ingen fm-web DB).
 * Cursor er høyeste behandlede sak-id; alle saker med høyere id polles.
 */
export async function pollStortingetApiDocuments(
  detectedAtIso: string,
  sinceSakId: string | null,
  deps: StortingetPollDeps = {},
): Promise<HurtigsporSourceDocument[]> {
  const sessionId = resolveStortingetSessionId(deps.sessionId);
  const saker = await fetchSakerForSessionVerification(sessionId);
  const cursorNum = sinceSakId ? sakIdNumber(sinceSakId) : 0;

  const candidates = saker
    .filter((sak) => sakIdNumber(String(sak.id)) > cursorNum)
    .sort((a, b) => sakIdNumber(String(a.id)) - sakIdNumber(String(b.id)));

  const out: HurtigsporSourceDocument[] = [];

  for (const sak of candidates) {
    const sakId = String(sak.id);
    const doc = await buildStortingetSourceFromApi(sakId, detectedAtIso);
    if (doc) out.push(doc);
    if (out.length >= 15) break;
  }

  return out;
}

async function buildStortingetSourceFromApi(
  sakId: string,
  detectedAtIso: string,
): Promise<HurtigsporSourceDocument | null> {
  const detail = await getSakDetailForVerification(sakId);
  if (!detail || detail.ferdigbehandlet !== true) return null;

  const title = detail.tittel?.trim() ?? '';
  const henvisning = detail.henvisning?.trim() ?? '';
  if (BUDGET_OR_RAMME_RE.test(title) || BUDGET_OR_RAMME_RE.test(henvisning)) return null;
  if (!/\blov\b/i.test(title) && !/\bL\b|\bLS\b/.test(henvisning)) return null;

  const voteringResult = await fetchSakVoteringerForVerification(sakId);
  const voteringer = voteringResult.ok ? voteringResult.data : [];
  const lawWhole = voteringer.find((v) => isLawWholeVotering(v) && voteringDecided(v));
  if (!lawWhole || lawWhole.vedtatt !== true) {
    return null;
  }

  const resultText = formatVoteringResultLine(lawWhole);
  if (!resultText) return null;

  const kortvedtak =
    typeof detail.kortvedtak === 'string' && detail.kortvedtak.trim()
      ? detail.kortvedtak.trim()
      : '';
  const vedtakstekst =
    typeof detail.vedtakstekst === 'string' && detail.vedtakstekst.trim()
      ? detail.vedtakstekst.trim()
      : '';

  const bodyParts = [title, kortvedtak, vedtakstekst, resultText].filter(Boolean);
  const bodyText = bodyParts.join('\n\n');
  if (bodyText.length < 24) return null;

  const sourceUrl = stortingetPublicSakUrl(sakId);

  const row = {
    sakId,
    title: title || `Sak ${sakId}`,
    resultText,
    decidedAtIso: voteringTimeIso(lawWhole),
    sourceUrl,
    bodyText,
  };

  return stortingetRowToSourceDocument(row, detectedAtIso);
}

export function matchedDedupeSourcesForStortinget(
  eventKind: HurtigsporSourceDocument['eventKind'],
): HurtigsporSourceKind[] {
  return eventKind === 'lov_vedtatt' ? ['stortinget', 'lovdata'] : ['stortinget'];
}

/** Eksportert for enhetstester. */
export function voteringDecided(v: SakVotering): boolean {
  const forCount = v.antall_for ?? 0;
  const motCount = v.antall_mot ?? 0;
  if (forCount + motCount > 0) return true;
  if (forCount < 0 || motCount < 0) {
    const label = `${v.votering_tema ?? ''} ${v.votering_resultat_type_tekst ?? ''}`;
    return v.vedtatt === true && /\benstemmig\b/i.test(label);
  }
  return false;
}

function formatVoteringResultLine(v: SakVotering): string | null {
  const tema = (v.votering_tema ?? '').trim();
  const adopted = v.vedtatt === true;
  if (isLawWholeVotering(v)) {
    return adopted ? 'Loven i sin helhet vedtatt.' : 'Loven i sin helhet forkastet.';
  }
  if (/\benstemmig\b/i.test(tema) && adopted) {
    return 'Enstemmig vedtatt.';
  }
  if (tema && adopted) {
    return `${tema} vedtatt.`;
  }
  if (tema && v.vedtatt === false) {
    return `${tema} forkastet.`;
  }
  return adopted ? 'Vedtatt.' : v.vedtatt === false ? 'Forkastet.' : null;
}

function voteringTimeIso(v: SakVotering): string | null {
  const raw = v.votering_tid ?? '';
  const match = raw.match(/\/Date\((\d+)/);
  if (match?.[1]) return new Date(Number.parseInt(match[1], 10)).toISOString();
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}