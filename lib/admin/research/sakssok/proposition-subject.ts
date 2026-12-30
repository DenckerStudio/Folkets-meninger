import { expandNorwegianToken } from '@/lib/admin/research/sakssok/norwegian-query';
import {
  buildSubjectMatterProfile,
  haystackMatchesSubjectMatterRelaxed,
  type SubjectMatterProfile,
} from '@/lib/admin/research/sakssok/subject-matter';
import { meaningfulQueryTerms } from '@/lib/admin/research/sakssok/query-terms';

export function buildPropositionSubjectProfile(
  problemStatement: string,
  corpusVocabulary: Set<string> = new Set(),
): SubjectMatterProfile {
  return buildSubjectMatterProfile(problemStatement, [], corpusVocabulary);
}

/** Kort hint til lokal-AI-prompt om kjernesubject fra brukerens søk. */
export function formatPropositionSubjectHint(problemStatement: string): string {
  const terms = meaningfulQueryTerms(problemStatement).filter((t) => t.length >= 3);
  if (terms.length === 0) return problemStatement.trim().slice(0, 120);
  return terms.slice(0, 8).join(', ');
}

/** Sjekk om sitat berører søkets emne (bokmål/nynorsk/ böyninger) — generelt, uten emnespesifikke regler. */
export function quoteTouchesPropositionSubject(
  quote: string,
  problemStatement: string,
  options: { corpusVocabulary?: Set<string> } = {},
): boolean {
  const subject = buildPropositionSubjectProfile(problemStatement, options.corpusVocabulary ?? new Set());
  if (subject.primaryTokens.length === 0) return true;
  return haystackMatchesSubjectMatterRelaxed(quote, subject);
}

/** Utvidede emnevarianter for tester og diagnostikk. */
export function propositionSubjectVariants(
  problemStatement: string,
  corpusVocabulary: Set<string> = new Set(),
): string[] {
  const tokens = meaningfulQueryTerms(problemStatement);
  const out = new Set<string>();
  for (const token of tokens) {
    for (const v of expandNorwegianToken(token, { corpusVocabulary })) {
      out.add(v);
    }
  }
  return [...out];
}