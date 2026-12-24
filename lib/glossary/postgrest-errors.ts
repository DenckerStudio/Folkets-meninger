type PostgrestLikeError = {
  code?: string;
  message?: string;
};

export function isMissingPoliticalGlossaryTable(error: PostgrestLikeError | null): boolean {
  if (!error) return false;
  if (error.code === '42P01' || error.code === 'PGRST205') return true;
  return /political_glossary_terms|does not exist|undefined_table/i.test(error.message ?? '');
}