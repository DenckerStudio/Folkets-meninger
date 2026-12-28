import { NextResponse } from 'next/server';
import type { EditorialInsightPayload } from '@/lib/admin/editorial-insight/types';
import { requireE2eModernization2cApi } from '@/lib/admin/modernization-2c/e2e-api-guard';

export const dynamic = 'force-dynamic';

const FIXTURE: EditorialInsightPayload = {
  periodDays: 30,
  generatedAt: new Date().toISOString(),
  sources: {
    topPages: { status: 'ready' },
    search: { status: 'ready' },
    formbricks: { status: 'ready' },
  },
  topPages: [],
  searchKeywords: [],
  feedback: [],
  readerSignals: [],
  themes: [
    {
      id: 'theme:1',
      title: 'E2E topp-tema energi',
      score: 420,
      suggestedAction: 'Vurder forklarende sak.',
      relatedPaths: ['/saker/energi'],
      relatedKeywords: ['energi'],
      readerSignals: ['interesse for strømstøtte'],
      groupedBy: 'deterministic',
      newsValueScore: 72,
      newsValueRationale: 'E2E deterministisk score.',
      newsValueAiUsed: false,
    },
  ],
  themeGrouping: 'deterministic',
  formbricksThemes: [
    {
      id: 'fb-theme-1',
      title: 'E2E Formbricks-tema',
      summary: '3 anonyme svar om bolig.',
      groupedBy: 'deterministic',
      answerCount: 3,
      newsValueScore: 40,
      newsValueRationale: 'E2E',
    },
  ],
  formbricksThemesConfigured: true,
};

export async function GET() {
  const guard = requireE2eModernization2cApi();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  return NextResponse.json(FIXTURE);
}