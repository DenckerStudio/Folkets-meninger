export function shouldShowAboutSuggestionsEmptyState(args: {
  loading: boolean;
  hasError: boolean;
  tableMessage: boolean;
  suggestionCount: number;
}): boolean {
  return !args.loading && !args.hasError && !args.tableMessage && args.suggestionCount === 0;
}