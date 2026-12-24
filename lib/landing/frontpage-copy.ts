import { routes } from '@/lib/routes';

export const FRONTPAGE_EDITORIAL_MAX_AGE_MS = 21 * 24 * 60 * 60 * 1000;

export const FRONTPAGE_SECTION = {
  heroEyebrow: 'Folkets forside',
  heroTitle: 'Aktuelt på Stortinget nå',
  heroSecondary: 'Ferske saker og voteringer',
  voteringStrip: 'Siste voteringer',
  communityTitle: 'Folkets meninger nå',
  pollsTitle: 'Aktive avstemninger',
  exploreTitle: 'Utforsk',
} as const;

export const FRONTPAGE_EXPLORE_CARDS = [
  {
    key: 'saker',
    title: 'Saker',
    description: 'Utforsk lovforslag og representantforslag fra Stortinget.',
    href: routes.saker,
  },
  {
    key: 'politikere',
    title: 'Politikere',
    description: 'Profiler, roller og stemmegang for representantene.',
    href: routes.politikere,
  },
  {
    key: 'sammenlign',
    title: 'Sammenlign partier',
    description: 'Se hvor partier og representanter stemmer likt og ulikt.',
    href: routes.sammenlign,
  },
  {
    key: 'partikartet',
    title: 'Partikartet',
    description: 'Enighetskart, allianser og filtre på komité og tema.',
    href: routes.partikartet,
  },
  {
    key: 'valgomat',
    title: 'Valgomat',
    description: 'Sammenlign dine holdninger med partiene på Stortinget.',
    href: routes.valgomat,
  },
  {
    key: 'blogg',
    title: 'Blogg og analyser',
    description: 'Redaksjonelle analyser og forklaringer på norsk.',
    href: routes.blogg,
  },
] as const;