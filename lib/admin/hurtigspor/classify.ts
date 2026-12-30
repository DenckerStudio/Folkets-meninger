import type { HurtigsporEventKind } from '@/lib/admin/hurtigspor/types';

const HEARING_TITLE_RE =
  /^(høring|høringsnotat|innspill til høring|offentlig høring)\b/i;

const VEDTAK_RE = /\b(lov\s+vedtatt|vedtatt|stortinget vedtok)\b/i;

export function classifyPrimarySourceText(
  title: string,
  body: string,
): HurtigsporEventKind | null {
  if (HEARING_TITLE_RE.test(title.trim())) return null;

  const combined = `${title}\n${body}`;
  const ikraftPhrase =
    /\b(lovfestes|settes i kraft|trer i kraft|ikrafttredelse|ikraftsetter)\b/i.test(combined);
  if (ikraftPhrase) {
    return 'lov_ikrafttredelse';
  }
  if (/\b(loven i sin helhet|lov i sin helhet)\b/i.test(combined) && VEDTAK_RE.test(combined)) {
    return 'lov_vedtatt';
  }
  if (VEDTAK_RE.test(combined) && /\blov\b/i.test(combined)) {
    return 'lov_vedtatt';
  }
  if (/\b(votering|avstemning)\b/i.test(combined) && /\b(vedtatt|forkastet|enstemmig)\b/i.test(combined)) {
    return 'ferdig_votering';
  }
  return null;
}