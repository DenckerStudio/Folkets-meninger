import { stortingetRowToSourceDocument } from '@/lib/admin/hurtigspor/parsers/stortinget-feed';
import type { HurtigsporSourceDocument, HurtigsporSourceKind } from '@/lib/admin/hurtigspor/types';
import { getSakDetailForVerification } from '@/lib/stortinget';
import { fetchSakerForSessionVerification } from '@/lib/blog/post-update-stortinget-saker-fetch';
import {
  fetchSakVoteringerForVerification,
  isLawWholeVotering,
} from '@/lib/stortinget-voteringer';
import { stortingetUrl, type StortingetFormat } from '@/lib/stortinget-utils';
import type { SakVotering } from '@/lib/alignment/types';

const DEFAULT_SESSION = '2024-2025';

export type StortingetPollDeps = {
  fetchImpl?: typeof fetch;
  sessionId?: string;
};

/**
 * Leser ferdigbehandlede lovsaker direkte fra data.stortinget.no (ingen fm-web DB).
 */
export async function pollStortingetApiDocuments(
  detectedAtIso: string,
  sinceSakId: string | null,
  deps: StortingetPollDeps = {},
): Promise<HurtigsporSourceDocument[]> {
  const sessionId =
    deps.sessionId ?? process.env.STORTINGET_SESSION_ID?.trim() ?? DEFAULT_SESSION;
  const saker = await fetchSakerForSessionVerification(sessionId);
  const sorted = saker.slice().sort((a, b) => String(b.id).localeCompare(String(a.id)));

  const out: HurtigsporSourceDocument[] = [];
  let pastCursor = sinceSakId === null;

  for (const sak of sorted) {
    const sakId = String(sak.id);
    if (!pastCursor) {
      if (sakId === sinceSakId) pastCursor = true;
      continue;
    }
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

  const voteringResult = await fetchSakVoteringerForVerification(sakId);
  const voteringer = voteringResult.ok ? voteringResult.data : [];
  const lawWhole = voteringer.find((v) => isLawWholeVotering(v) && voteringDecided(v));
  const finished = pickFinishedLawVote(voteringer);
  const primary = lawWhole ?? finished;
  if (!primary) return null;

  const resultText = formatVoteringResultLine(primary);
  if (!resultText) return null;

  const kortvedtak =
    typeof detail.kortvedtak === 'string' && detail.kortvedtak.trim()
      ? detail.kortvedtak.trim()
      : '';
  const bodyText = [detail.tittel, kortvedtak, resultText, detail.vedtakstekst ?? '']
    .filter(Boolean)
    .join('\n\n');

  const sourceUrl = stortingetUrl('/eksport/sak', {
    sakid: sakId,
    format: 'json' satisfies StortingetFormat,
  });

  const row = {
    sakId,
    title: detail.tittel?.trim() ?? `Sak ${sakId}`,
    resultText,
    decidedAtIso: voteringTimeIso(primary),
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

function pickFinishedLawVote(voteringer: SakVotering[]): SakVotering | null {
  const candidates = voteringer.filter((v) => voteringDecided(v));
  const law = candidates.filter((v) => isLawWholeVotering(v));
  if (law.length > 0) return law[law.length - 1];
  return candidates.length > 0 ? candidates[candidates.length - 1] : null;
}

function voteringDecided(v: SakVotering): boolean {
  return (v.antall_for ?? 0) + (v.antall_mot ?? 0) > 0;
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