/** Klassifiser normativt innhold fra cue-ord — returner null når retning er uklar. */
export function classifyCueArgumentStance(text: string): 'for' | 'against' | null {
  const t = text.trim();
  if (t.length < 20) return null;
  if (/\b(bør ikke|ikke akseptabelt|motstanderne|motstand mot|advarer|frykter|farligere|ulempe)\b/i.test(t)) {
    return 'against';
  }
  if (/\b(kritiserer|kritikk av|taler imot|motsetter seg)\b/i.test(t)) return 'against';
  if (/(?<![\p{L}æøå])må(?![\p{L}æøå])/iu.test(t) && !/\bbør ikke\b/i.test(t)) return 'for';
  if (/\b(bør|trenger|fordel|støtter|mener at)\b/i.test(t)) return 'for';
  return null;
}

export function parseAiArgumentStance(stanceRaw: string): 'for' | 'against' | null {
  const s = stanceRaw.trim().toLowerCase();
  if (s === 'against' || s === 'mot') return 'against';
  if (s === 'for' || s === 'pro') return 'for';
  return null;
}

export function holderAppearsInSource(holder: string, sourceText: string): boolean {
  const h = holder.trim();
  if (!h) return false;
  const norm = (x: string) => x.toLowerCase().replace(/\s+/g, ' ');
  if (norm(sourceText).includes(norm(h))) return true;
  const withoutParty = h.replace(/\s*\([^)]+\)\s*$/g, '').trim();
  if (withoutParty !== h && norm(sourceText).includes(norm(withoutParty))) return true;
  const parts = withoutParty.split(/\s+/).filter((p) => p.length >= 3);
  if (parts.length >= 2) {
    const src = norm(sourceText);
    return parts.every((p) => src.includes(p.toLowerCase()));
  }
  return norm(sourceText).includes(norm(withoutParty));
}