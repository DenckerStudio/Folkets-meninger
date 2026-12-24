export const POLITICAL_GLOSSARY_CACHE_TAG = 'political-glossary' as const;

export const POLITICAL_GLOSSARY_REVALIDATE_SECONDS = 300;

export const GLOSSARY_CATEGORIES = [
  'stortinget',
  'lovgivning',
  'budsjett',
  'valg',
  'forvaltning',
] as const;

export type GlossaryCategory = (typeof GLOSSARY_CATEGORIES)[number];

export const GLOSSARY_TERM_MAX_LENGTH = 120;
export const GLOSSARY_SLUG_MAX_LENGTH = 120;
export const GLOSSARY_SHORT_DEFINITION_MAX_LENGTH = 280;
export const GLOSSARY_SHORT_DEFINITION_MIN_LENGTH = 10;
export const GLOSSARY_ALIASES_MAX_COUNT = 40;
export const GLOSSARY_ALIAS_MAX_LENGTH = 80;

export const GLOSSARY_CATEGORY_LABELS: Record<GlossaryCategory, string> = {
  stortinget: 'Stortinget',
  lovgivning: 'Lovgivning',
  budsjett: 'Budsjett',
  valg: 'Valg',
  forvaltning: 'Forvaltning',
};