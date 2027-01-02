import type { HurtigsporEventKind } from '@/lib/admin/hurtigspor/types';

const HEARING_TITLE_RE =
  /^(høring|høringsnotat|innspill til høring|offentlig høring)\b/i;

const OVERVIEW_TITLE_RE = /^oversikt over\b/i;

const STATIC_INFO_TITLE_RE =
  /^(nyheter og pressemeldinger|aktuelt|dokumenter|departementet|tema|relatert)\b/i;

/** Kun pressemeldinger og vedtak/resolusjoner — ikke oversiktssider eller statisk info. */
const PRESS_OR_RESOLUTION_TITLE_RE =
  /^(lovfester|mer |regjeringen |stortinget |sanksjon|kongelig resolusjon|endringer i lov)/i;

const LOV_VEDTAK_BODY_RE =
  /\b(loven i sin helhet|lov i sin helhet|stortinget har vedtatt|lov vedtatt)\b/i;

export function classifyPrimarySourceText(
  title: string,
  body: string,
): HurtigsporEventKind | null {
  const trimmedTitle = title.trim();
  if (!trimmedTitle) return null;
  if (HEARING_TITLE_RE.test(trimmedTitle)) return null;
  if (OVERVIEW_TITLE_RE.test(trimmedTitle)) return null;
  if (STATIC_INFO_TITLE_RE.test(trimmedTitle)) return null;

  const combined = `${trimmedTitle}\n${body}`;
  const looksLikePressOrResolution =
    PRESS_OR_RESOLUTION_TITLE_RE.test(trimmedTitle) ||
    /\b(pressemelding|kongelig resolusjon|lovvedtak)\b/i.test(combined);
  if (!looksLikePressOrResolution) return null;

  const ikraftPhrase =
    /\b(lovfestes|settes i kraft|trer i kraft|ikrafttredelse|ikraftsetter)\b/i.test(combined);
  if (ikraftPhrase) {
    return 'lov_ikrafttredelse';
  }
  if (LOV_VEDTAK_BODY_RE.test(combined) && /\bvedtatt\b/i.test(combined)) {
    return 'lov_vedtatt';
  }
  if (
    /\b(votering|avstemning)\b/i.test(combined) &&
    /\b(vedtatt|forkastet|enstemmig)\b/i.test(combined) &&
    /\blov\b/i.test(combined)
  ) {
    return 'ferdig_votering';
  }
  return null;
}