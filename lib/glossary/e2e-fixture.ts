import type { PublicPoliticalGlossaryTerm } from '@/lib/glossary/types';

/** Deterministisk begrepsliste for Playwright (når `FM_GLOSSARY_E2E_PAGE=1`). */
export const GLOSSARY_E2E_FIXTURE_TERMS: PublicPoliticalGlossaryTerm[] = [
  {
    slug: 'e2e-begrep',
    term: 'E2eBegrepsord',
    aliases: ['e2ebegrepsord'],
    short_definition: 'Kort forklaring brukt i automatisert test av begrepsverktøytips.',
    category: 'stortinget',
    read_more_url: 'https://www.folkets-meninger.no/faq',
  },
];