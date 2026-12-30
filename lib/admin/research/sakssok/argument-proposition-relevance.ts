import { quoteTouchesPropositionSubject } from '@/lib/admin/research/sakssok/proposition-subject';

export { formatPropositionSubjectHint } from '@/lib/admin/research/sakssok/proposition-subject';

/** Generell emnekobling — ingen emnespesifikke regler. Primær filtrering skjer via lokal AI. */
export function argumentQuoteAddressesProposition(input: {
  quote: string;
  argumentProposition: string;
  problemStatement: string;
}): boolean {
  void input.argumentProposition;
  return quoteTouchesPropositionSubject(input.quote, input.problemStatement);
}