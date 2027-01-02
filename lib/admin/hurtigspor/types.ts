export const HURTIGSPOR_PIPELINE_STATES = [
  'detected',
  'generated',
  'checks_passed',
  'held',
  'published',
  'stopped',
  'failed',
  'draft',
] as const;

export type HurtigsporPipelineState = (typeof HURTIGSPOR_PIPELINE_STATES)[number];

export const HURTIGSPOR_EVENT_KINDS = [
  'lov_vedtatt',
  'lov_ikrafttredelse',
  'ferdig_votering',
] as const;

export type HurtigsporEventKind = (typeof HURTIGSPOR_EVENT_KINDS)[number];

export const HURTIGSPOR_SOURCE_KINDS = [
  'regjeringen_rss',
  'lovdata',
  'stortinget',
] as const;

export type HurtigsporSourceKind = (typeof HURTIGSPOR_SOURCE_KINDS)[number];

/** Én primærdokument-kilde — alt innhold bygges kun fra denne. */
export type HurtigsporSourceDocument = {
  schema: 'fm-hurtigspor-source-v1';
  sourceKind: HurtigsporSourceKind;
  sourceUrl: string;
  title: string;
  bodyText: string;
  publishedAtIso: string | null;
  detectedAtIso: string;
  eventKind: HurtigsporEventKind;
  /** Parser-ekstraherte fakta (kun fra bodyText/tittel). */
  facts: {
    ikraftDato: string | null;
    actor: 'stortinget' | 'regjering' | 'direktorat' | 'ukjent';
    voteResult: string | null;
    lawRef: string | null;
    stortingSakId: string | null;
  };
};

export type HurtigsporGeneratedContent = {
  schema: 'fm-hurtigspor-content-v1';
  blogTitle: string;
  blogExcerpt: string;
  blogBodyMd: string;
  xText: string;
  blueskyText: string;
  usedAiSmoothing: boolean;
  templateFallback: boolean;
  primarySourceUrl: string;
  optionalSakUrl: string | null;
};

export type HurtigsporMediaBenchmark = {
  outlet: 'VG' | 'NRK';
  title: string;
  url: string;
  publishedAtIso: string | null;
};

export type HurtigsporItemRow = {
  id: string;
  pipelineState: HurtigsporPipelineState;
  eventKind: HurtigsporEventKind;
  triggeringSource: HurtigsporSourceKind;
  dedupeKey: string;
  sourceDocument: HurtigsporSourceDocument;
  matchedDedupeSources: HurtigsporSourceKind[];
  generatedContent: HurtigsporGeneratedContent | null;
  internalFactReceipt: Record<string, unknown>;
  heldUntil: string | null;
  shadowRun: boolean;
  stopRequested: boolean;
  publishedAt: string | null;
  cmsPostId: string | null;
  cmsSlug: string | null;
  blogPublicUrl: string | null;
  failureReason: string | null;
  skipReason: string | null;
  mediaBenchmarks: HurtigsporMediaBenchmark[];
  earliestDetectedAt: string;
  createdAt: string;
  updatedAt: string;
};

export type HurtigsporSettingsRow = {
  shadowMode: boolean;
  /** Når true stoppes alt, inkl. deteksjonsvarsler. */
  killSwitch: boolean;
  holdMinutes: number;
  dailyCap: number;
  quietStartLocal: string;
  quietEndLocal: string;
  pollIntervalMinutes: number;
  sourceAllowlist: HurtigsporSourceKind[];
  lastDigestNotifiedOn: string | null;
};