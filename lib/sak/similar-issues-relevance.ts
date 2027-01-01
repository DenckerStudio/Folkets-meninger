import type { SimilarSakFacets } from './similar-issues-labels';
import { sharedSubstantiveTitleTerms } from '@/lib/search/topic-relevance-evidence';

// A shared parliamentary category or case kind is often very broad. Do not use
// these labels alone as evidence of a topic relation.
const broad = new Set(['stortinget', 'politikk', 'lovgivning', 'generelt', 'annet', 'andre', 'administrasjon', 'offentlig forvaltning']);

export function similarIssueEvidence(input: {
  currentTitle: string;
  candidateTitle: string;
  current?: SimilarSakFacets | null;
  candidate?: SimilarSakFacets | null;
}): string[] {
  const currentTopics = new Set((input.current?.emner ?? []).map(x => x.trim().toLocaleLowerCase('nb-NO')).filter(x => x && !broad.has(x)));
  const sharedTopics = [...new Set((input.candidate?.emner ?? []).filter(x => currentTopics.has(x.trim().toLocaleLowerCase('nb-NO'))))];
  if (sharedTopics.length) return [`Samme emne: ${sharedTopics.slice(0,2).join(', ')}`];
  const words = sharedSubstantiveTitleTerms(input.currentTitle, input.candidateTitle);
  return words.length >= 2 ? [`Felles nøkkelord: ${words.join(', ')}`] : [];
}
