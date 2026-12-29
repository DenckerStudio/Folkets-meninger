import type { SakssokDossier } from '@/lib/admin/research/sakssok/schema';

export const SAKSSOK_E2E_PROBLEM = 'Tesla FSD godkjenning i Norge';

export const sakssokE2eDossier: SakssokDossier = {
  status_summary:
    'Sakssøk for «Tesla FSD godkjenning i Norge» med faste testdata. Vurder lovhenvisning og utdrag selv.',
  regulation: {
    reference: 'vegtrafikkloven § 30',
    excerpt:
      'Føreren skal til enhver tid opptre hensynsfullt og varsomt, og være i stand til å kontrollere kjøretøyet.',
    url: 'https://lovdata.no/dokument/NL/lov/1965-06-18-4/§30',
    date: '2025-01-01',
    attribution: 'Lovdata (NLOD 2.0)',
  },
  arguments_for: [
    {
      text: 'Tilhengerne mener FSD kan redusere ulykker når systemet overvåkes av oppmerksom fører.',
      url: 'https://www.elbil24.no/test/fsd-stotte',
      date: '2025-11-12',
      verified: true,
    },
  ],
  arguments_against: [
    {
      text: 'Motstanderen peker på at godkjenning krever dokumentasjon av sikkerhet i norske forhold.',
      url: 'https://www.vegvesen.no/test/fsd-kritikk',
      date: '2025-10-03',
      verified: true,
    },
  ],
  positions: [
    {
      text: 'Statens vegvesen: Ingen generell godkjenning av FSD uten typegodkjenning.',
      url: 'https://www.vegvesen.no/test/fsd-veivesen',
      date: '2025-09-20',
      verified: true,
      holder_kind: 'etat',
    },
  ],
  timeline: [
    {
      date: '2025-09-20',
      label: 'Vegvesen presiserer krav til FSD',
      url: 'https://www.vegvesen.no/test/fsd-veivesen',
    },
    {
      date: '2025-11-12',
      label: 'Elbil24 omtaler regulatoriske hindre',
      url: 'https://www.elbil24.no/test/fsd-stotte',
    },
  ],
  gaps: ['Ingen EUR-Lex-treff i testdata.'],
  missing_counterpart: null,
  generated_at: '2025-12-01T10:00:00.000Z',
};

export const sakssokE2eFactReceipt = JSON.stringify(
  {
    schema: 'fm-admin-sakssok-fact-receipt-v1',
    sources_used: [
      { title: 'Vegvesen', url: 'https://www.vegvesen.no/test/fsd-veivesen', source_type: 'etat' },
    ],
    verified_claims: 3,
    flagged_claims: 0,
    missing_counterpart: false,
    notes: [],
  },
  null,
  2,
);