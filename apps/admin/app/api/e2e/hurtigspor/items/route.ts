import type { HurtigsporItemRow, HurtigsporSettingsRow } from '@/lib/admin/hurtigspor/types';
import { isHurtigsporE2eMode } from '@/lib/admin/hurtigspor/e2e-mode';
import { buildDualLinkSomeText } from '@/lib/admin/hurtigspor/some-text';

const primaryUrl =
  'https://www.regjeringen.no/no/aktuelt/lovfester-generell-bevapning-av-politiet/id3198626/';
const blogUrl = 'https://www.folkets-meninger.no/blogg/lovfester-generell-bevapning-av-politiet';
const blogTitle = 'Lovfester generell bevæpning av politiet';
const bodySentences =
  'Justis- og beredskapsdepartementet melder at Stortinget har vedtatt endringene i politiloven.\n\n1.januar 2027 lovfestes ordningen om generell bevæpning av politiet. Politiet skal i alminnelighet være bevæpnet med skytevåpen i tjenesten.';
const somePreview = buildDualLinkSomeText({
  title: blogTitle,
  primaryUrl,
  blogUrl,
});

const mockSettings: HurtigsporSettingsRow = {
  shadowMode: true,
  killSwitch: false,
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
    sourceUrl: primaryUrl,
    title: blogTitle,
    bodyText: `${blogTitle}\n\n${bodySentences}`,
    publishedAtIso: '2026-12-30T07:43:00.000Z',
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
    blogTitle,
    blogExcerpt: '1. januar 2027 lovfestes ordningen om generell bevæpning av politiet.',
    blogBodyMd: `1. januar 2027 lovfestes ordningen om generell bevæpning av politiet.\n\nJustis- og beredskapsdepartementet melder at Stortinget har vedtatt endringene i politiloven.\n\nPolitiet skal i alminnelighet være bevæpnet med skytevåpen i tjenesten.\n\nKilde: [primærkilde](${primaryUrl})`,
    xText: somePreview,
    blueskyText: somePreview,
    usedAiSmoothing: false,
    templateFallback: true,
    primarySourceUrl: primaryUrl,
    optionalSakUrl: null,
  },
  internalFactReceipt: {
    schema: 'fm-hurtigspor-fact-receipt-v1',
    sourceKind: 'regjeringen_rss',
    sourceUrl: primaryUrl,
    eventKind: 'lov_ikrafttredelse',
    verbatimCheckOk: true,
    factsFromSourceOnly: {
      ikraftDato: '1. januar 2027',
      actor: 'regjering',
      lawRef: 'politiloven',
    },
    generatedAt: '2026-12-30T08:00:00.000Z',
  },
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
      title: blogTitle,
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