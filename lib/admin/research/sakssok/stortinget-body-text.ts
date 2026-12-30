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

/** Behold utdrag rundt distinkte treff — ikke dokumenthodet — til LLM-stadier. */
export function extractDistinctiveTermWindows(
  fullText: string,
  profile: SakssokRelevanceProfile,
  maxLen: number = SAKSSOK_LLM_BODY_MAX_CHARS,
): string {
  const text = fullText.trim();
  if (!text) return '';
  if (text.length <= maxLen) return text;

  const variants = distinctiveVariantsForWindows(profile);
  const windows: Array<{ start: number; end: number }> = [];
  for (const variant of variants) {
    for (const idx of findVariantOccurrences(text, variant)) {
      windows.push({ start: idx, end: idx + variant.length });
    }
  }
  const merged = mergeWindows(windows, 1_400, text.length);
  if (merged.length === 0) {
    return extractRelevantExcerpt(text, profile, maxLen);
  }

  const parts: string[] = [];
  let used = 0;
  const separator = '\n\n[…]\n\n';
  for (let i = 0; i < merged.length; i += 1) {
    const w = merged[i]!;
    const chunk = text.slice(w.start, w.end).trim();
    if (!chunk) continue;
    const nextLen = used + chunk.length + (parts.length > 0 ? separator.length : 0);
    if (nextLen > maxLen) {
      const remaining = maxLen - used - (parts.length > 0 ? separator.length : 0);
      if (remaining > 400) parts.push(chunk.slice(0, remaining).trim());
      break;
    }
    if (parts.length > 0) used += separator.length;
    used += chunk.length;
    parts.push(chunk);
  }
  const joined = parts.join(separator);
  return joined.length > 0 ? joined : extractRelevantExcerpt(text, profile, maxLen);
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