import {
  canonicalDocumentRefKey, extractDocumentReferenceTokens, isIncompleteCanonicalDocumentRef,
  normalizeDocumentRefSourceText, parseCanonicalDocumentRef,
} from '@/lib/blog/post-update-document-ref';
import { extractSakIdFromStortingetUrl } from '@/lib/blog/post-update-stortinget-links';

const ID = /^[1-9]\d{0,11}$/;
const SESSION = /^(\d{4})-(\d{4})$/;
const OFFICIAL_HOSTS = new Set(['www.stortinget.no', 'stortinget.no', 'data.stortinget.no', 'www.regjeringen.no', 'regjeringen.no']);
const MAX_CASES = 4_000;
const MAX_ARTICLE_CHARS = 50_000;
const MAX_ARTICLE_LINKS = 100;
const PHRASE_WORDS = 4;
const STOPWORDS = new Set([
  'representantforslag', 'stortingsrepresentantene', 'lovforslag', 'forslag', 'endringer',
  'regjeringen', 'stortinget', 'norge', 'norsk', 'norske', 'saken', 'saker', 'tiltak',
  'stortingets', 'skal', 'ikke', 'dette', 'denne', 'slike', 'sikre', 'styrke', 'flere',
  'bedre', 'gjøre', 'fremme', 'gjennom', 'arbeidet', 'videre', 'innen', 'etter', 'foran',
]);

export type VerifiedRssCatalogCase = {
  id: string;
  session: string;
  title: string;
  shortTitle?: string;
  /** Exact references from official Stortinget case metadata, not model guesses. */
  reference?: string;
  /** Publication URLs tied to this case by verified official metadata. */
  publicationUrls?: readonly string[];
};

export type RssCaseCatalogue = {
  /** Include all current AND closed cases from the relevant official session lists. */
  cases: readonly VerifiedRssCatalogCase[];
  completeSessions: readonly string[];
  /** False for a bounded pending-case shortlist or partial session read. */
  titleCatalogueComplete: boolean;
  /** True only after all relevant cases' official publication links were checked. */
  publicationCatalogueComplete: boolean;
  eligibleCaseIds: readonly string[];
};

export type RssCaseSignal = {
  url: string;
  headline: string;
  /** Trusted reader's bounded MAIN ARTICLE text and outgoing citations, not navigation or an AI summary.
   * The matcher itself cannot authenticate an article. Results are always for review.
   */
  article?: { sourceUrl: string; mainText: string; citationUrls: readonly string[] } | null;
};

type LinkEvidence = { kind: 'case_url' | 'publication_url' | 'document_reference' | 'multiword_title'; value: string };
type MatchBase = { reviewOnly: true; autoLink: false };
export type RssCaseMatch =
  | (MatchBase & { decision: 'exact_case_url' | 'exact_publication_url' | 'exact_reference' | 'title_candidate'; issueId: string; evidence: LinkEvidence[] })
  | (MatchBase & { decision: 'hold' | 'unmatched'; reason: string });

function hold(reason: string): RssCaseMatch {
  return { decision: 'hold', reason, reviewOnly: true, autoLink: false };
}
const unmatched: RssCaseMatch = { decision: 'unmatched', reason: 'no_specific_case_evidence', reviewOnly: true, autoLink: false };

function validSession(value: string): boolean {
  const match = SESSION.exec(value);
  return Boolean(match && Number(match[2]) === Number(match[1]) + 1);
}

function safeHttps(raw: string, officialLegacy = false): URL | null {
  try {
    if (typeof raw !== 'string' || !raw || raw.length > 4_000 || /[\u0000-\u0020\u007f\\]/.test(raw.trim())) return null;
    const url = new URL(raw.startsWith('//') && officialLegacy ? `https:${raw}` : raw);
    if (officialLegacy && OFFICIAL_HOSTS.has(url.hostname) && url.protocol === 'http:') url.protocol = 'https:';
    if (url.protocol !== 'https:' || url.username || url.password || url.port ||
        !/\.[a-z]{2,}$/i.test(url.hostname)) return null;
    url.hash = '';
    return url;
  } catch {
    return null;
  }
}

/** Full path/query validation: an unrelated hostname containing stortinget.no is not an official case URL. */
function directCaseId(url: URL): string | null {
  const web = extractSakIdFromStortingetUrl(url.toString());
  if (web) return ID.test(web) ? web : null;
  if (url.hostname !== 'data.stortinget.no' || url.pathname !== '/eksport/sak') return null;
  const values = url.searchParams.getAll('sakid');
  return values.length === 1 && ID.test(values[0]) ? values[0] : null;
}

function isDirectCasePath(url: URL): boolean {
  return (['www.stortinget.no', 'stortinget.no'].includes(url.hostname) &&
    /^\/no\/Saker-og-publikasjoner\/Saker\/Sak\/?$/i.test(url.pathname)) ||
    (url.hostname === 'data.stortinget.no' && url.pathname === '/eksport/sak');
}

/** Canonical publication identities, not fuzzy URL substrings. Government section query is same document. */
function publicationIdentity(url: URL): string | null {
  const path = url.pathname.toLowerCase();
  if (url.hostname === 'data.stortinget.no' && path === '/eksport/publikasjon') {
    const ids = url.searchParams.getAll('publikasjonid');
    return ids.length === 1 && /^[a-z0-9][a-z0-9-]{1,150}$/i.test(ids[0]) ? `stort:pub:${ids[0].toLowerCase()}` : null;
  }
  if (['www.stortinget.no', 'stortinget.no'].includes(url.hostname)) {
    const match = /^\/no\/saker-og-publikasjoner\/publikasjoner\/[^/]+\/[^/]+\/([a-z0-9][a-z0-9-]{1,150})\/?$/.exec(path);
    return match ? `stort:pub:${match[1]}` : null;
  }
  if (['www.regjeringen.no', 'regjeringen.no'].includes(url.hostname)) {
    const doc = /^\/no\/dokumenter\/[^/]+\/(id\d+)\/?$/.exec(path);
    if (doc) return `reg:doc:${doc[1]}`;
    const legacy = /^\/id\/(prp[0-9a-z]+)\/?$/.exec(path);
    if (legacy) return `reg:legacy:${legacy[1]}`;
  }
  return null;
}

function recognizedPublicationPath(url: URL): boolean {
  if (url.hostname === 'data.stortinget.no') return url.pathname === '/eksport/publikasjon';
  if (['www.stortinget.no', 'stortinget.no'].includes(url.hostname)) {
    return /^\/no\/saker-og-publikasjoner\/publikasjoner\/[^/]+\/[^/]+\/[^/]+/i.test(url.pathname);
  }
  return publicationIdentity(url) !== null;
}

function refs(text: string) {
  const normalized = normalizeDocumentRefSourceText(text)
    .replace(/\bRepresentantforslag\s+(\d+\s*[A-ZÅÆØ]{1,2}\s*\()/giu, 'Dokument 8:$1');
  const tokens = extractDocumentReferenceTokens(normalized);
  // Explicit reference beginnings without a complete session must not fall back to a title guess.
  const starts = [...normalized.matchAll(/\b(?:Prop\.\s*\d+|Innst\.\s*\d+|Meld\.\s*St\.\s*\d+|Dokument\s*8\s*:?\s*\d+)/giu)];
  const incomplete = starts.some(start => {
    const token = tokens.find(item => normalized.slice(start.index).startsWith(item));
    const parsed = token ? parseCanonicalDocumentRef(token) : null;
    return !parsed || isIncompleteCanonicalDocumentRef(parsed);
  });
  const keys = new Map<string, { session: string; token: string }>();
  for (const token of tokens) {
    const parsed = parseCanonicalDocumentRef(token);
    if (!parsed || isIncompleteCanonicalDocumentRef(parsed)) continue;
    keys.set(canonicalDocumentRefKey(parsed), { session: `${parsed.sessionStart}-${parsed.sessionEnd}`, token });
  }
  return { keys, incomplete };
}

function words(raw: string): string[] {
  const subject = raw.normalize('NFKC').toLocaleLowerCase('nb-NO').trim()
    .replace(/^representantforslag(?:\s+fra.*?)?\s+om\s+/u, '')
    .replace(/^(?:forslag\s+om|endringer\s+i|lov\s+om)\s+/u, '');
  return subject.split(/[^\p{L}\p{N}]+/u).filter(word => word.length >= 4 && !STOPWORDS.has(word) && /\p{L}/u.test(word));
}

function phrases(tokens: string[]): Set<string> {
  return new Set(Array.from({ length: Math.max(0, tokens.length - PHRASE_WORDS + 1) }, (_, i) =>
    tokens.slice(i, i + PHRASE_WORDS).join(' ')));
}

function addIndex(index: Map<string, Set<string>>, key: string, id: string) {
  const ids = index.get(key) ?? new Set<string>();
  ids.add(id);
  index.set(key, ids);
}

/** Build the bounded catalogue once for a batch. No database, network, AI or writes. */
export function createRssCaseMatcher(catalogue: RssCaseCatalogue): (signal: RssCaseSignal) => RssCaseMatch {
  const cases = new Map<string, VerifiedRssCatalogCase>();
  const complete = new Set(catalogue.completeSessions);
  const eligible = new Set(catalogue.eligibleCaseIds);
  const pubIndex = new Map<string, Set<string>>();
  const refIndex = new Map<string, Set<string>>();
  const phraseIndex = new Map<string, Set<string>>();
  const wordIndex = new Map<string, Set<string>>();
  let publicationIdentitiesValid = true;
  if (!catalogue.cases.length || catalogue.cases.length > MAX_CASES ||
      [...complete].some(session => typeof session !== 'string' || !validSession(session))) return () => hold('invalid_catalogue');
  for (const row of catalogue.cases) {
    if (typeof row.id !== 'string' || !ID.test(row.id) || cases.has(row.id) ||
        typeof row.session !== 'string' || !validSession(row.session) ||
        typeof row.title !== 'string' || !row.title.trim() || row.title.length > 2_000 ||
        (row.shortTitle !== undefined && (typeof row.shortTitle !== 'string' || row.shortTitle.length > 2_000)) ||
        (row.reference !== undefined && (typeof row.reference !== 'string' || row.reference.length > 2_000)) ||
        (row.publicationUrls !== undefined && (!Array.isArray(row.publicationUrls) || row.publicationUrls.length > 80))) {
      return () => hold('invalid_catalogue');
    }
    cases.set(row.id, row);
    for (const key of refs(row.reference ?? '').keys.keys()) addIndex(refIndex, key, row.id);
    for (const raw of row.publicationUrls ?? []) {
      const url = safeHttps(raw, true);
      const key = url ? publicationIdentity(url) : null;
      if (key) addIndex(pubIndex, key, row.id);
      else publicationIdentitiesValid = false;
    }
    for (const title of [row.title, row.shortTitle ?? '']) {
      const tokens = words(title);
      for (const word of tokens) addIndex(wordIndex, word, row.id);
      for (const phrase of phrases(tokens)) addIndex(phraseIndex, phrase, row.id);
    }
  }
  if ([...eligible].some(id => !cases.has(id))) return () => hold('invalid_candidate_scope');
  const titlesComplete = catalogue.titleCatalogueComplete && [...cases.values()].every(row => complete.has(row.session));
  const publicationsComplete = titlesComplete && catalogue.publicationCatalogueComplete && publicationIdentitiesValid &&
    [...cases.values()].every(row => Array.isArray(row.publicationUrls));

  return (signal: RssCaseSignal): RssCaseMatch => {
    const signalUrl = safeHttps(signal.url);
    if (!signalUrl || typeof signal.headline !== 'string' || !signal.headline.trim() || signal.headline.length > 2_000) return hold('invalid_signal');
    const article = signal.article;
    if (article && (safeHttps(article.sourceUrl)?.href !== signalUrl.href ||
        typeof article.mainText !== 'string' || !article.mainText.trim() ||
        article.mainText.length > MAX_ARTICLE_CHARS || !Array.isArray(article.citationUrls) ||
        article.citationUrls.length > MAX_ARTICLE_LINKS || article.citationUrls.some(url => typeof url !== 'string'))) {
      return hold('invalid_article_evidence');
    }

    const direct = new Map<string, LinkEvidence>();
    const publication = new Map<string, LinkEvidence>();
    const reference = new Map<string, LinkEvidence>();
    for (const raw of [signal.url, ...(article?.citationUrls ?? [])]) {
      const url = safeHttps(raw);
      if (!url || !OFFICIAL_HOSTS.has(url.hostname)) continue;
      if (isDirectCasePath(url)) {
        const id = directCaseId(url);
        if (!id || !cases.has(id)) return hold('unresolved_official_case');
        direct.set(id, { kind: 'case_url', value: id });
      }
      if (recognizedPublicationPath(url)) {
        const key = publicationIdentity(url);
        const matched = key ? pubIndex.get(key) : null;
        if (!publicationsComplete || !matched || matched.size !== 1) return hold('unresolved_or_shared_publication');
        const id = [...matched][0];
        publication.set(id, { kind: 'publication_url', value: key! });
      }
    }
    const foundRefs = refs(`${signal.headline}\n${article?.mainText ?? ''}`);
    if (foundRefs.incomplete) return hold('incomplete_document_reference');
    for (const [key, ref] of foundRefs.keys) {
      const matches = refIndex.get(key);
      if (!complete.has(ref.session) || !matches || matches.size !== 1 ||
          !complete.has(cases.get([...matches][0])?.session ?? '')) return hold('unresolved_or_shared_document_reference');
      reference.set([...matches][0], { kind: 'document_reference', value: ref.token });
    }

    const exactIds = new Set([...direct.keys(), ...publication.keys(), ...reference.keys()]);
    if (exactIds.size > 1) return hold('conflicting_official_evidence');
    if (exactIds.size === 1) {
      const id = [...exactIds][0];
      if (!eligible.has(id)) return hold('exact_case_outside_candidate_scope');
      const evidence = [direct.get(id), publication.get(id), reference.get(id)].filter((item): item is LinkEvidence => Boolean(item));
      const decision = direct.has(id) ? 'exact_case_url' : publication.has(id) ? 'exact_publication_url' : 'exact_reference';
      return { decision, issueId: id, evidence, reviewOnly: true, autoLink: false };
    }

    // No title-only link: require the same ordered multiword phrase in the headline AND
    // source-bound main article, unique across complete official session catalogues.
    if (!article || !titlesComplete) return unmatched;
    const headlinePhrases = phrases(words(signal.headline));
    const bodyPhrases = phrases(words(article.mainText));
    const phraseMatches = new Map<string, Set<string>>();
    for (const phrase of headlinePhrases) {
      if (!bodyPhrases.has(phrase)) continue;
      for (const id of phraseIndex.get(phrase) ?? []) addIndex(phraseMatches, id, phrase);
    }
    if (phraseMatches.size > 1) return hold('ambiguous_multiword_title');
    if (phraseMatches.size === 0) return unmatched;
    const [id, matchedPhrases] = [...phraseMatches][0];
    if (!eligible.has(id)) return hold('title_case_outside_candidate_scope');
    const distinctive = [...matchedPhrases].filter(phrase =>
      phraseIndex.get(phrase)?.size === 1 && new Set(phrase.split(' ')).size === PHRASE_WORDS &&
      phrase.split(' ').filter(word => wordIndex.get(word)?.size === 1).length >= 2);
    if (!distinctive.length) return hold('insufficient_distinctive_title_evidence');
    return { decision: 'title_candidate', issueId: id,
      evidence: [{ kind: 'multiword_title', value: distinctive.sort()[0] }], reviewOnly: true, autoLink: false };
  };
}
