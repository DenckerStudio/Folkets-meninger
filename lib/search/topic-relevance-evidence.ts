/**
 * Conservative lexical evidence for public suggestions, not a semantic classifier.
 * Generic parliamentary formulae and common verbs do not establish a topic link.
 * We abstain on weak evidence rather than turn retrieval rank into a factual claim.
 */
const GENERIC = new Set(`representantforslag representant representanter representantane stortingsrepresentant stortingsrepresentantene stortingsrepresentantane stortinget storting stortingsmelding regjering regjeringen departement departementet komite komiteen innstilling innstillingen tilråding forslag forslaget lovforslag lovendring lovendringer endring endringer endre styrke styrking sikre sikring fremme fremming legge tilrette tilrettelegging bedre bedring øke redusere redusert økning gjennomføre gjennomføring bidra umiddelbart nødvendige nødvendighet konkrete tiltak tiltakene politisk nasjonal nasjonale norsk norske norge landet situasjon vurdering vurderinger arbeid medvirkning krav regler regelverk ordning ordninger forhold rettigheter utvikling videreføre videreføring myndighet myndigheter myndighetene kapasitet forutsigbarhet forutsigbarheten virkelige verdier tilbake flytte største norges`.split(/\s+/u));

function stem(word: string): string {
  // Only remove common inflectional endings on longer tokens. Avoid short prefix matches.
  for (const suffix of ['hetene','hetens','heten','heter','elsene','elsens','elsen','elser','else','ingene','ingen','inger','ende','enes','ene','ers','er','ens','en','et','e']) {
    if (word.endsWith(suffix) && word.length - suffix.length >= 6) return word.slice(0, -suffix.length);
  }
  return word;
}
const genericStems = new Set([...GENERIC].map(stem));

function terms(text: string): Map<string,string> {
  const out = new Map<string,string>();
  for (const word of text.normalize('NFKC').toLocaleLowerCase('nb-NO').match(/[\p{L}]{5,}/gu) ?? []) {
    const base = stem(word);
    if (GENERIC.has(word) || genericStems.has(base)) continue;
    if (!out.has(base)) out.set(base, word);
  }
  return out;
}

/** Strip official boilerplate and proposal-author preamble before matching the subject. */
function subjectTitle(text: string): string {
  return text.replace(/^\s*(?:representantforslag(?:\s+(?:fra|frå)\s+[^:]*?)?|forslag|proposisjon|innstilling)\s+om\s+/iu, '').trim();
}

/** Two distinct substantive terms in both the candidate title and displayed excerpt. */
export function topicExcerptEvidence(input: { title: string; candidateTitle: string; excerpt: string | null }): string[] {
  if (!input.excerpt) return [];
  const current = terms(subjectTitle(input.title));
  const candidate = terms(subjectTitle(input.candidateTitle));
  const evidence = terms(input.excerpt);
  const intersection = [...current].filter(([word]) => candidate.has(word) && evidence.has(word));
  return intersection.length >= 2 ? intersection.map(([,original]) => original).slice(0, 3) : [];
}

/** Conservative title overlap for related-case listings (not evidence of a final decision). */
export function sharedSubstantiveTitleTerms(title: string, candidateTitle: string): string[] {
  const a = terms(subjectTitle(title));
  const b = terms(subjectTitle(candidateTitle));
  const shared = [...a].filter(([key]) => b.has(key));
  return shared.length >= 2 ? shared.map(([,original]) => original).slice(0, 3) : [];
}

/** Safe lexical lookup hints from an official title, not relevance evidence by themselves. */
export function substantiveTitleSearchTerms(title: string): string[] {
  return [...terms(subjectTitle(title)).keys()].slice(0, 6);
}

/** An actual program-text quote and an official case excerpt share two substantive words,
 * of which at least one is also a salient term in the official case title. */
export function sourceAnchoredQuoteEvidence(input: { title: string; excerpt: string; quote: string }): string[] {
  const title = terms(subjectTitle(input.title));
  const excerpt = terms(input.excerpt);
  const quote = terms(input.quote);
  const shared = [...quote].filter(([key]) => excerpt.has(key));
  const anchors = shared.filter(([key]) => title.has(key));
  if (shared.length < 2 || anchors.length === 0) return [];
  return [...anchors, ...shared.filter(([key]) => !title.has(key))].slice(0, 3).map(([,original]) => original);
}

export function sharesSubstantiveTitleAnchor(title: string, quote: string): boolean {
  const source = terms(subjectTitle(title));
  return [...terms(quote).keys()].some(key => source.has(key));
}
