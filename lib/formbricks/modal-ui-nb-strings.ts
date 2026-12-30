/** Exact-match oversettelser for innebygd engelsk i Formbricks SDK (default language). */
export const FORMBRICKS_MODAL_ROOT_SELECTOR = '#formbricks-modal-container';

/** Formbricks 6.2.0 branding: «Powered by» og mellomrom som egne tekstnoder i [data-fb-part="branding"]. */
export const FORMBRICKS_BRANDING_PART_SELECTOR = '[data-fb-part="branding"]';
export const BRANDING_POWERED_BY_TRIM_EN = 'Powered by';
export const BRANDING_POWERED_BY_TRIM_NB = 'Drevet av';

export const FORMBRICKS_UI_LITERAL_NB = [
  ['Required', 'Påkrevd'],
  ['This field is required', 'Dette feltet er påkrevd'],
  ['Powered by Formbricks', 'Drevet av Formbricks'],
  ['Survey Dialog', 'Undersøkelse'],
  ['Finish', 'Send'],
  ['Next', 'Neste'],
  ['Back', 'Tilbake'],
  ['Close', 'Lukk'],
  ['Submit', 'Send'],
] as const satisfies ReadonlyArray<readonly [string, string]>;

export const FORMBRICKS_UI_ARIA_NB = [
  ['Close survey', 'Lukk undersøkelsen'],
  ['Survey Dialog', 'Undersøkelse'],
  ['Survey progress', 'Fremdrift i undersøkelsen'],
] as const satisfies ReadonlyArray<readonly [string, string]>;

export function translateFormbricksUiLiteral(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return text;
  for (const [en, nb] of FORMBRICKS_UI_LITERAL_NB) {
    if (trimmed === en) {
      const leading = text.match(/^\s*/)?.[0] ?? '';
      const trailing = text.match(/\s*$/)?.[0] ?? '';
      return `${leading}${nb}${trailing}`;
    }
  }
  return text;
}