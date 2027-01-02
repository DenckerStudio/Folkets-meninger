import type { HurtigsporEventKind, HurtigsporSourceDocument } from '@/lib/admin/hurtigspor/types';
import { extractIkraftDateBoundToPhrase } from '@/lib/admin/hurtigspor/date-extract';

const LAW_RE = /\b(lov\s+om\s+[^.]{3,120}|endringslov|politiloven)\b/i;
const SAK_ID_RE = /\bsak\s*(?:nr\.?|ID)?\s*(\d{5,8})\b/i;

export function extractFactsFromSourceText(
  bodyText: string,
  eventKind: HurtigsporEventKind,
): HurtigsporSourceDocument['facts'] {
  const ikraftExtract = extractIkraftDateBoundToPhrase(bodyText);
  const ikraftDato = ikraftExtract.ok ? ikraftExtract.dateText : null;
  const lawRef = bodyText.match(LAW_RE)?.[0]?.trim() ?? null;
  const sakId = bodyText.match(SAK_ID_RE)?.[1] ?? null;

  let actor: HurtigsporSourceDocument['facts']['actor'] = 'ukjent';
  if (/\bstortinget\b/i.test(bodyText)) actor = 'stortinget';
  else if (/\b(regjeringen|departementet|justis- og beredskapsdepartementet)\b/i.test(bodyText)) {
    actor = 'regjering';
  } else if (/\bdirektoratet\b/i.test(bodyText)) actor = 'direktorat';

  let voteResult: string | null = null;
  if (eventKind === 'ferdig_votering' || eventKind === 'lov_vedtatt') {
    const resultLine =
      bodyText.match(/[^\n]*(?:enstemmig vedtatt|loven i sin helhet|vedtatt|forkastet)[^\n.]*/i)?.[0] ??
      null;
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