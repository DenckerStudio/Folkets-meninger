import { decodeHtmlEntities } from '@/lib/blog/post-update-document-ref';

function normalizeComparable(text: string): string {
  return decodeHtmlEntities(text).toLowerCase().replace(/\s+/g, ' ').trim();
}

export function argumentQuoteDedupeKey(quote: string): string {
  return normalizeComparable(quote).replace(/[.,!?;:«»"']/g, '').slice(0, 220);
}

const CASE_TITLE_START_RE =
  /^(?:representantforslag|innstilling|grunnlovsforslag|innstillingsforslag)\s+fra\b/iu;
const FRAGMENT_OM_ONLY_RE = /^om\s+\S/iu;

/** Saks-/forslagstitler og «om …»-fragmenter fra agenda, ikke debattargumenter. */
export function isCaseTitleOrFragmentArgument(quote: string): boolean {
  const q = normalizeComparable(quote);
  if (CASE_TITLE_START_RE.test(q)) return true;
  if (q.length < 95 && FRAGMENT_OM_ONLY_RE.test(q)) return true;
  if (/^innstilling fra\s+.+\s+om\s+/iu.test(q) && q.length < 200) return true;
  return false;
}

const DESCRIPTIVE_OPEN_RE = /^i\s+meld\.\s*st\./iu;
const DESCRIPTIVE_VARSLET_RE = /\bvarslet\s+den\s+daværende\s+regjeringen\b/iu;

const EVALUATIVE_CUE_RE =
  /\b(mener|bør|burde|skal|støtter|motsetter|advarer|tilrår|anbefaler|foreslår|er\s+imot|er\s+for|flertallet|mindretallet|uenig|enig|ønsker|krever|avviser|favør|fører\s+til\s+at)\b/iu;

/** Krever normativt innhold — ikke ren bakgrunn/historikk. */
export function isNonEvaluativeArgumentQuote(quote: string): boolean {
  const q = quote.trim();
  if (!q) return true;
  if (DESCRIPTIVE_OPEN_RE.test(q) && DESCRIPTIVE_VARSLET_RE.test(q)) return true;
  if (DESCRIPTIVE_OPEN_RE.test(q) && !EVALUATIVE_CUE_RE.test(q)) return true;
  if (!EVALUATIVE_CUE_RE.test(q) && /\(\d{4}\s*-\s*\d{4}\)/.test(q) && q.length < 220) {
    return true;
  }
  return false;
}

/** Avvis dokumenttitler og ultrakorte «sitater» som ikke er argumenter. */
export function isBareTitleArgument(quote: string, title: string, sourceText: string): boolean {
  const q = normalizeComparable(quote);
  if (q.length < 28) return true;
  if (isCaseTitleOrFragmentArgument(quote)) return true;
  if (isNonEvaluativeArgumentQuote(quote)) return true;
  const t = normalizeComparable(title);
  if (t && q === t) return true;
  if (t.length >= 12 && q.startsWith(t.slice(0, Math.min(t.length, 60)))) return true;
  const source = normalizeComparable(sourceText);
  if (t && q.length <= t.length + 8 && source.includes(q) && q.length < 120) {
    const idx = source.indexOf(q);
    if (idx >= 0 && idx < 400) return true;
  }
  return false;
}