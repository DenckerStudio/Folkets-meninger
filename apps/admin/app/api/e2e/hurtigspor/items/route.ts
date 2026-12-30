import type { HurtigsporItemRow, HurtigsporSettingsRow } from '@/lib/admin/hurtigspor/types';
import { isHurtigsporE2eMode } from '@/lib/admin/hurtigspor/e2e-mode';

const mockSettings: HurtigsporSettingsRow = {
  shadowMode: true,
  killSwitch: true,
  holdMinutes: 15,
  dailyCap: 4,
  quietStartLocal: '23:00',
  quietEndLocal: '06:30',
  pollIntervalMinutes: 5,
  sourceAllowlist: ['regjeringen_rss', 'lovdata', 'stortinget'],
  lastDigestNotifiedOn: null,
};

const mockItem: HurtigsporItemRow = {
  id: 'e2e-hurtigspor-1',
  pipelineState: 'held',
  eventKind: 'lov_ikrafttredelse',
  triggeringSource: 'regjeringen_rss',
  dedupeKey: 'lov:politiloven:1-januar-2027',
  sourceDocument: {
    schema: 'fm-hurtigspor-source-v1',
    sourceKind: 'regjeringen_rss',
    sourceUrl: 'https://www.regjeringen.no/no/aktuelt/vapen-blir-hovedregel-for-politiet/id3086787/',
    title: 'Våpen blir hovedregel for politiet',
    bodyText:
      'Regjeringen ikraftsetter endringer i politiloven. Endringene trer i kraft 1. januar 2027.',
    publishedAtIso: '2026-12-30T07:30:00.000Z',
    detectedAtIso: '2026-12-30T07:54:00.000Z',
    eventKind: 'lov_ikrafttredelse',
    facts: {
      ikraftDato: '1. januar 2027',
      actor: 'regjering',
      voteResult: null,
      lawRef: 'politiloven',
      stortingSakId: null,
    },
  },
  matchedDedupeSources: [],
  generatedContent: {
    schema: 'fm-hurtigspor-content-v1',
    blogTitle: 'Våpen blir hovedregel for politiet',
    blogExcerpt: 'Regjeringen har besluttet at endringer i politiloven trer i kraft 1. januar 2027.',
    blogBodyMd:
      'Regjeringen har besluttet at endringer i politiloven trer i kraft 1. januar 2027.\n\nKilde: [primærkilde](https://www.regjeringen.no/no/aktuelt/vapen-blir-hovedregel-for-politiet/id3086787/)',
    xText: 'Våpen blir hovedregel for politiet https://www.regjeringen.no/no/aktuelt/vapen-blir-hovedregel-for-politiet/id3086787/',
    blueskyText: 'Våpen blir hovedregel for politiet https://www.regjeringen.no/no/aktuelt/vapen-blir-hovedregel-for-politiet/id3086787/',
    usedAiSmoothing: false,
    templateFallback: true,
    primarySourceUrl:
      'https://www.regjeringen.no/no/aktuelt/vapen-blir-hovedregel-for-politiet/id3086787/',
    optionalSakUrl: null,
  },
  internalFactReceipt: { schema: 'fm-hurtigspor-fact-receipt-v1' },
  heldUntil: '2026-12-30T08:09:00.000Z',
  shadowRun: true,
  stopRequested: false,
  publishedAt: null,
  cmsPostId: null,
  cmsSlug: null,
  blogPublicUrl: null,
  failureReason: null,
  skipReason: null,
  mediaBenchmarks: [
    {
      outlet: 'VG',
      title: 'Våpen blir hovedregel for politiet',
      url: 'https://www.vg.no/nyheter/i/example',
      publishedAtIso: '2026-12-30T07:54:00.000Z',
    },
  ],
  earliestDetectedAt: '2026-12-30T07:54:00.000Z',
  createdAt: '2026-12-30T07:54:00.000Z',
  updatedAt: '2026-12-30T07:54:00.000Z',
};

export async function GET(): Promise<Response> {
  if (!isHurtigsporE2eMode()) {
    return Response.json({ error: 'E2E ikke aktivert' }, { status: 404 });
  }
  return Response.json({ items: [mockItem], settings: mockSettings, tableMissing: false });
}