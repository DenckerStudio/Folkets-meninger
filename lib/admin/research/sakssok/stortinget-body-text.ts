import { escapeRegExp, haystackContainsVariant } from '@/lib/admin/research/sakssok/norwegian-query';
import type { SakssokRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import {
  filterStortingetPublicationsAfterEnrichWithLog,
  isStortingetPublicationHit,
} from '@/lib/admin/research/sakssok/hit-relevance';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';
import { extractRelevantExcerpt } from '@/lib/admin/research/sakssok/excerpt-extract';
import { isStortingetReferatPublication } from '@/lib/admin/research/sakssok/stortinget-referat';

/** Må matche `local-ai.ts` kildeutdrag (12_000). */
export const SAKSSOK_LLM_BODY_MAX_CHARS = 12_000;
export const SAKSSOK_STORTINGET_RELEVANCE_MAX_CHARS = 2_500_000;

export function haystackLacksDistinctiveSubjectTerms(
  text: string,
  profile: SakssokRelevanceProfile,
): boolean {
  const hay = text.trim();
  if (!hay) return true;
  const subjectDistinctive = profile.concepts.filter(
    (c) => c.distinctive && profile.subjectConceptIds.has(c.id),
  );
  if (subjectDistinctive.length === 0) return false;
  return !subjectDistinctive.some((concept) =>
    concept.variants.some((variant) => haystackContainsVariant(hay, variant)),
  );
}

function distinctiveVariantsForWindows(profile: SakssokRelevanceProfile): string[] {
  const variants = new Set<string>();
  for (const concept of profile.concepts.filter(
    (c) => c.distinctive && profile.subjectConceptIds.has(c.id),
  )) {
    for (const variant of concept.variants) {
      const v = variant.toLowerCase().trim();
      if (v.length >= 3) variants.add(v);
    }
  }
  for (const token of profile.subjectMatter.primaryTokens) {
    if (token.length >= 6) {
      for (let prefixLen = Math.min(5, token.length - 2); prefixLen >= 3; prefixLen -= 1) {
        variants.add(token.slice(0, prefixLen).toLowerCase());
      }
    }
  }
  return [...variants];
}

function findVariantOccurrences(text: string, variant: string): number[] {
  const v = variant.toLowerCase();
  if (v.length < 3) return [];
  const re = new RegExp(`(?:^|[^a-zæøå])${escapeRegExp(v)}(?:[^a-zæøå]|$)`, 'gi');
  const indices: number[] = [];
  for (const match of text.matchAll(re)) {
    const idx = match.index;
    if (typeof idx === 'number') indices.push(idx);
  }
  return indices;
}

const COMMITTEE_REMARK_ANCHOR_RE =
  /\b(?:komiteens?\s+merknader|flertallet|mindretallet|fra\s+mindretall|uenige?|disse\s+medlemmer|(?:\w+\s+)?merknader\s+fra|representantane|representantene)\b/gi;

const COMMITTEE_FOR_RE = /\bflertallet\b/i;
const COMMITTEE_AGAINST_RE =
  /\b(?:mindretallet|fra\s+mindretall|uenige?|disse\s+medlemmer)\b/i;

type TextWindow = { start: number; end: number; priority: number };

function mergeWindows(
  windows: Array<{ start: number; end: number }>,
  pad: number,
  textLen: number,
): Array<{ start: number; end: number }> {
  if (windows.length === 0) return [];
  const expanded = windows
    .map((w) => ({
      start: Math.max(0, w.start - pad),
      end: Math.min(textLen, w.end + pad),
    }))
    .sort((a, b) => a.start - b.start);
  const merged: Array<{ start: number; end: number }> = [expanded[0]!];
  for (let i = 1; i < expanded.length; i += 1) {
    const prev = merged[merged.length - 1]!;
    const cur = expanded[i]!;
    if (cur.start <= prev.end + 80) {
      prev.end = Math.max(prev.end, cur.end);
    } else {
      merged.push({ ...cur });
    }
  }
  return merged;
}

function committeeRemarkWindows(text: string, pad: number): TextWindow[] {
  const windows: TextWindow[] = [];
  for (const match of text.matchAll(COMMITTEE_REMARK_ANCHOR_RE)) {
    const idx = match.index;
    if (typeof idx !== 'number') continue;
    const anchor = match[0] ?? '';
    windows.push({
      start: Math.max(0, idx - pad),
      end: Math.min(text.length, idx + anchor.length + pad),
      priority: /flertallet|mindretallet/i.test(anchor) ? 3 : 2,
    });
  }
  return windows;
}

function mergedPriorityWindows(
  raw: Array<{ start: number; end: number; priority: number }>,
  textLen: number,
): TextWindow[] {
  if (raw.length === 0) return [];
  const sorted = [...raw].sort((a, b) => a.start - b.start);
  const merged: TextWindow[] = [{ ...sorted[0]! }];
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = merged[merged.length - 1]!;
    const cur = sorted[i]!;
    if (cur.start <= prev.end + 80) {
      prev.end = Math.max(prev.end, cur.end);
      prev.priority = Math.max(prev.priority, cur.priority);
    } else {
      merged.push({ ...cur });
    }
  }
  return merged.map((w) => ({
    ...w,
    start: Math.max(0, w.start),
    end: Math.min(textLen, w.end),
  }));
}

function chunkFromWindow(text: string, window: TextWindow): string {
  return text.slice(window.start, window.end).trim();
}

function assembleChunksWithinBudget(chunks: string[], maxLen: number): string {
  const separator = '\n\n[…]\n\n';
  const selected: string[] = [];
  let used = 0;
  for (const chunk of chunks) {
    const trimmed = chunk.trim();
    if (!trimmed) continue;
    const nextLen = used + trimmed.length + (selected.length > 0 ? separator.length : 0);
    if (nextLen > maxLen) {
      const remaining = maxLen - used - (selected.length > 0 ? separator.length : 0);
      if (remaining > 500) selected.push(trimmed.slice(0, remaining).trim());
      break;
    }
    if (selected.length > 0) used += separator.length;
    used += trimmed.length;
    selected.push(trimmed);
  }
  return selected.join(separator);
}

function extractCommitteeRemarkSections(text: string): string[] {
  return text
    .split(/(?=\bKomiteens\s+merknader\b)/i)
    .map((part) => part.trim())
    .filter((part) => part.length >= 200);
}

function extractStanceBalancedSnippet(section: string, maxLen: number): string {
  const markers: number[] = [];
  for (const re of [COMMITTEE_FOR_RE, COMMITTEE_AGAINST_RE]) {
    re.lastIndex = 0;
    const match = re.exec(section);
    if (match?.index != null) markers.push(match.index);
  }
  if (markers.length === 0) return '';
  const start = Math.max(0, Math.min(...markers) - Math.floor(maxLen * 0.35));
  return section.slice(start, start + maxLen).trim();
}

function tryAssembleCommitteeRemarkSections(
  text: string,
  profile: SakssokRelevanceProfile,
  maxLen: number,
): string | null {
  const sections = extractCommitteeRemarkSections(text);
  if (sections.length < 1) return null;
  const variants = distinctiveVariantsForWindows(profile);
  const subjectDistinctive = profile.concepts.some(
    (c) => c.distinctive && profile.subjectConceptIds.has(c.id),
  );
  const ranked = sections
    .map((section) => {
      let variantHits = 0;
      for (const variant of variants) {
        if (haystackContainsVariant(section, variant)) variantHits += 1;
      }
      const stanceScore =
        (COMMITTEE_FOR_RE.test(section) ? 2 : 0) +
        (COMMITTEE_AGAINST_RE.test(section) ? 2 : 0);
      return { section, score: variantHits * 5 + stanceScore, variantHits };
    })
    .filter((row) => row.score > 0 && (!subjectDistinctive || row.variantHits > 0))
    .sort((a, b) => b.score - a.score);
  if (ranked.length === 0) return null;
  const separator = '\n\n[…]\n\n';
  const selected: string[] = [];
  let used = 0;
  for (const row of ranked) {
    const remaining = maxLen - used - (selected.length > 0 ? separator.length : 0);
    if (remaining < 600) break;
    let chunk =
      row.section.length > remaining
        ? extractDistinctiveTermWindows(row.section, profile, remaining, {
            skipCommitteeSections: true,
          })
        : row.section.trim();
    if (!chunk || chunk.length < 80) continue;
    if (selected.length > 0) used += separator.length;
    used += chunk.length;
    selected.push(chunk);
  }
  let assembled = selected.join(separator);
  if (
    assembled.length > 0 &&
    !llmBodyWindowCoversCommitteeStances(assembled) &&
    ranked[0]
  ) {
    const remaining = maxLen - assembled.length - separator.length;
    if (remaining > 900) {
      const stanceSnippet = extractStanceBalancedSnippet(ranked[0].section, remaining);
      if (stanceSnippet.length > 80) {
        assembled = `${assembled}${separator}${stanceSnippet}`;
      }
    }
  }
  if (assembled.length < 400) return null;
  return assembled.slice(0, maxLen);
}

function assembleWindowsWithinBudget(
  text: string,
  windows: TextWindow[],
  maxLen: number,
  profile?: SakssokRelevanceProfile,
): string {
  const separator = '\n\n[…]\n\n';
  const chunks = windows
    .map((w) => ({
      window: w,
      text: chunkFromWindow(text, w),
      hasFlertall: COMMITTEE_FOR_RE.test(text.slice(w.start, w.end)),
      hasMindretall: COMMITTEE_AGAINST_RE.test(text.slice(w.start, w.end)),
    }))
    .filter((row) => row.text.length >= 40);

  const selected: string[] = [];
  const usedWindowKeys = new Set<string>();
  let used = 0;

  const tryAdd = (chunk: string, key: string) => {
    if (!chunk || usedWindowKeys.has(key)) return;
    const nextLen = used + chunk.length + (selected.length > 0 ? separator.length : 0);
    if (nextLen > maxLen) return;
    if (selected.length > 0) used += separator.length;
    used += chunk.length;
    selected.push(chunk);
    usedWindowKeys.add(key);
  };

  const variants = profile ? distinctiveVariantsForWindows(profile) : [];
  const subjectInChunk = (chunkText: string) =>
    variants.length > 0 &&
    variants.some((variant) => haystackContainsVariant(chunkText, variant));

  const pickBest = (predicate: (row: (typeof chunks)[0]) => boolean) => {
    const candidates = chunks.filter(
      (row) => predicate(row) && !usedWindowKeys.has(`${row.window.start}:${row.window.end}`),
    );
    candidates.sort((a, b) => {
      const aSubject = subjectInChunk(a.text) ? 1 : 0;
      const bSubject = subjectInChunk(b.text) ? 1 : 0;
      if (bSubject !== aSubject) return bSubject - aSubject;
      return b.window.priority - a.window.priority || b.text.length - a.text.length;
    });
    return candidates[0];
  };

  const mindretall = pickBest((row) => row.hasMindretall);
  const flertall = pickBest((row) => row.hasFlertall);
  if (flertall) tryAdd(flertall.text, `${flertall.window.start}:${flertall.window.end}`);
  if (mindretall) tryAdd(mindretall.text, `${mindretall.window.start}:${mindretall.window.end}`);

  const remaining = chunks
    .filter((row) => !usedWindowKeys.has(`${row.window.start}:${row.window.end}`))
    .sort((a, b) => b.window.priority - a.window.priority || b.text.length - a.text.length);

  for (const row of remaining) {
    tryAdd(row.text, `${row.window.start}:${row.window.end}`);
    if (used >= maxLen - 400) break;
  }

  if (selected.length === 0) return '';
  return selected.join(separator);
}

/** Behold utdrag rundt distinkte treff — ikke dokumenthodet — til LLM-stadier. */
export function extractDistinctiveTermWindows(
  fullText: string,
  profile: SakssokRelevanceProfile,
  maxLen: number = SAKSSOK_LLM_BODY_MAX_CHARS,
  options: { skipCommitteeSections?: boolean } = {},
): string {
  const text = fullText.trim();
  if (!text) return '';
  if (text.length <= maxLen) return text;

  const committeeSections = options.skipCommitteeSections
    ? null
    : tryAssembleCommitteeRemarkSections(text, profile, maxLen);
  if (committeeSections && llmBodyWindowCoversCommitteeStances(committeeSections)) {
    const subjectDistinctive = profile.concepts.some(
      (c) => c.distinctive && profile.subjectConceptIds.has(c.id),
    );
    const variants = distinctiveVariantsForWindows(profile);
    const hasSubjectInWindow =
      !subjectDistinctive ||
      variants.some((variant) => haystackContainsVariant(committeeSections, variant));
    if (hasSubjectInWindow) return committeeSections;
  }

  const variants = distinctiveVariantsForWindows(profile);
  const rawWindows: TextWindow[] = [];
  for (const variant of variants) {
    for (const idx of findVariantOccurrences(text, variant)) {
      rawWindows.push({
        start: idx,
        end: idx + variant.length,
        priority: 1,
      });
    }
  }
  const variantMerged = mergeWindows(
    rawWindows.map((w) => ({ start: w.start, end: w.end })),
    1_400,
    text.length,
  ).map((w) => ({ ...w, priority: 1 as const }));
  const merged = mergedPriorityWindows([...variantMerged, ...committeeRemarkWindows(text, 3_200)], text.length);
  if (merged.length === 0) {
    return extractRelevantExcerpt(text, profile, maxLen);
  }

  let joined = assembleWindowsWithinBudget(text, merged, maxLen, profile);
  if (
    joined.length > 0 &&
    !llmBodyWindowCoversCommitteeStances(joined) &&
    committeeSections &&
    committeeSections.length > joined.length * 0.35
  ) {
    joined = assembleChunksWithinBudget(
      [committeeSections, joined].filter((part) => part.trim().length > 0),
      maxLen,
    );
  }
  if (joined.length > 0) return joined;
  if (committeeSections) return committeeSections.slice(0, maxLen);
  return extractRelevantExcerpt(text, profile, maxLen);
}

/** Om vinduet har både flertalls- og mindretalls formuleringer (for argument-ekstraksjon). */
export function llmBodyWindowCoversCommitteeStances(text: string): boolean {
  const sample = text.trim();
  if (!sample) return false;
  return COMMITTEE_FOR_RE.test(sample) && COMMITTEE_AGAINST_RE.test(sample);
}

export function applyBodyTextWindowsForLlm(
  hits: SakssokSourceHit[],
  profile: SakssokRelevanceProfile,
): SakssokSourceHit[] {
  return hits.map((hit) => {
    const full = hit.bodyTextFull?.trim() || hit.bodyText?.trim();
    if (!full) {
      const next = { ...hit };
      delete next.bodyTextFull;
      return next;
    }
    const needsWindow =
      Boolean(hit.bodyTextFull) ||
      full.length > SAKSSOK_LLM_BODY_MAX_CHARS ||
      isStortingetReferatPublication(hit.url, full);
    if (!needsWindow) {
      const next = { ...hit, bodyText: full };
      delete next.bodyTextFull;
      return next;
    }
    const windowed = extractDistinctiveTermWindows(full, profile, SAKSSOK_LLM_BODY_MAX_CHARS);
    const next: SakssokSourceHit = { ...hit, bodyText: windowed };
    delete next.bodyTextFull;
    return next;
  });
}

export function postProcessStortingetEnrichedHits(
  hits: SakssokSourceHit[],
  profile: SakssokRelevanceProfile,
): SakssokSourceHit[] {
  const publications: SakssokSourceHit[] = [];
  const windowCandidates: SakssokSourceHit[] = [];
  const rest: SakssokSourceHit[] = [];

  for (const hit of hits) {
    if (isStortingetPublicationHit(hit)) {
      publications.push(hit);
      continue;
    }
    const full = hit.bodyTextFull?.trim() || hit.bodyText?.trim() || '';
    if (isStortingetReferatPublication(hit.url, full)) {
      windowCandidates.push(hit);
      continue;
    }
    rest.push(hit);
  }

  const keptPublications = filterStortingetPublicationsAfterEnrichWithLog(publications, profile, {
    logDrops: true,
  });
  const windowed = applyBodyTextWindowsForLlm(
    [...keptPublications, ...windowCandidates],
    profile,
  );
  return [...rest, ...windowed];
}