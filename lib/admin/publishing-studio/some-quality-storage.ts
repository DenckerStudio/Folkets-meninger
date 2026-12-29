import type { PublishingSomeChannel } from '@/lib/admin/publishing-studio/channels';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';
import { resolveSomeCaseKey } from '@/lib/admin/publishing-studio/some-motor/case-key';
import {
  buildCaseDedupIndex,
  buildPublishedCaseKeysByChannel,
  resolveCanonicalCaseKey,
} from '@/lib/admin/publishing-studio/some-motor/canonical-case';
import { verifySomeLinkShowsArticle } from '@/lib/admin/publishing-studio/some-motor/link-verify';
import { runSomeQualityGates, type SomeThreadPart } from '@/lib/admin/publishing-studio/some-motor/quality-gates';
import {
  mirrorBodyTextFromThreadParts,
  normalizeThreadParts,
} from '@/lib/admin/publishing-studio/some-motor/thread-publish-sync';

export type SomeDraftQualityContext = {
  allDrafts: SomeDraftRow[];
  jobChannelRows?: Array<{ caseKey: string; channel: string; status: string }>;
  blogSlugToIssueId?: ReadonlyMap<string, string>;
  loadSourceCorpus?: (draft: SomeDraftRow) => Promise<string>;
  fetchImpl?: typeof fetch;
};

function buildGateInput(input: {
  channel: PublishingSomeChannel;
  bodyText: string;
  linkUrl?: string | null;
  hashtags?: string[];
  threadParts?: SomeThreadPart[];
  relatedKind?: SomeDraftRow['relatedKind'];
  relatedId?: string | null;
  issueId?: string | null;
  generationFingerprint?: string | null;
  internalFactReceipt?: Record<string, unknown>;
  sourceCorpus?: string;
  relatedTitle?: string | null;
  linkReachable?: boolean | null;
  context?: SomeDraftQualityContext;
  draftForCanonical?: Pick<
    SomeDraftRow,
    'relatedKind' | 'relatedId' | 'generationFingerprint' | 'internalFactReceipt' | 'linkUrl' | 'caseKey'
  >;
}) {
  const blogSlugToIssueId = input.context?.blogSlugToIssueId;
  const caseKey = resolveSomeCaseKey({
    relatedKind: input.relatedKind ?? null,
    relatedId: input.relatedId ?? null,
    issueId: input.issueId ?? null,
  });
  const canonicalCaseKey = input.draftForCanonical
    ? resolveCanonicalCaseKey(input.draftForCanonical, blogSlugToIssueId)
    : caseKey;

  let duplicateChannelKeys: ReadonlySet<string> | undefined;
  let publishedCaseKeysOnChannel: ReadonlySet<string> | undefined;

  if (input.context) {
    const dedup = buildCaseDedupIndex(input.context.allDrafts, blogSlugToIssueId);
    duplicateChannelKeys = dedup.duplicateChannelKeys;
    publishedCaseKeysOnChannel = buildPublishedCaseKeysByChannel(
      input.context.allDrafts,
      input.context.jobChannelRows ?? [],
    );
  }

  const threadParts = normalizeThreadParts(input.threadParts ?? []);
  const bodyText = mirrorBodyTextFromThreadParts(threadParts) || input.bodyText;

  return {
    channel: input.channel,
    bodyText,
    linkUrl: input.linkUrl ?? null,
    hashtags: input.hashtags,
    threadParts,
    sourceCorpus: input.sourceCorpus,
    generationFingerprint: input.generationFingerprint ?? null,
    caseKey,
    canonicalCaseKey,
    relatedTitle: input.relatedTitle ?? null,
    internalFactReceipt: input.internalFactReceipt,
    duplicateChannelKeys,
    publishedCaseKeysOnChannel,
    linkReachable: input.linkReachable,
  };
}

export async function buildSomeDraftStorageQualityFieldsAsync(input: {
  channel: PublishingSomeChannel;
  bodyText: string;
  linkUrl?: string | null;
  hashtags?: string[];
  threadParts?: SomeThreadPart[];
  relatedKind?: SomeDraftRow['relatedKind'];
  relatedId?: string | null;
  relatedTitle?: string | null;
  issueId?: string | null;
  generationFingerprint?: string | null;
  internalFactReceipt?: Record<string, unknown>;
  sourceCorpus?: string;
  context?: SomeDraftQualityContext;
  draftForCanonical?: Pick<
    SomeDraftRow,
    'relatedKind' | 'relatedId' | 'generationFingerprint' | 'internalFactReceipt' | 'linkUrl' | 'caseKey'
  >;
  fetchImpl?: typeof fetch;
  skipLinkVerify?: boolean;
}): Promise<{
  case_key: string | null;
  thread_parts: SomeThreadPart[];
  quality_gate: Record<string, unknown>;
}> {
  const link = input.linkUrl?.trim() ?? '';
  let linkReachable: boolean | null = null;
  if (link && !input.skipLinkVerify) {
    const check = await verifySomeLinkShowsArticle(link, { fetchImpl: input.fetchImpl });
    linkReachable = check.ok;
  } else if (!link) {
    linkReachable = null;
  }

  const canonical: Pick<
    SomeDraftRow,
    'relatedKind' | 'relatedId' | 'generationFingerprint' | 'internalFactReceipt' | 'linkUrl' | 'caseKey'
  > =
    input.draftForCanonical ?? {
      relatedKind: input.relatedKind ?? null,
      relatedId: input.relatedId ?? null,
      generationFingerprint: input.generationFingerprint ?? null,
      internalFactReceipt: input.internalFactReceipt ?? {},
      linkUrl: input.linkUrl ?? null,
      caseKey: null,
    };

  const case_key =
    resolveCanonicalCaseKey(canonical, input.context?.blogSlugToIssueId) ??
    resolveSomeCaseKey({
      relatedKind: input.relatedKind ?? null,
      relatedId: input.relatedId ?? null,
      issueId: input.issueId ?? null,
    });

  const threadParts = input.threadParts ?? [];
  const gate = runSomeQualityGates(
    buildGateInput({
      ...input,
      linkReachable,
      draftForCanonical: { ...canonical, caseKey: case_key },
    }),
  );

  return {
    case_key,
    thread_parts: threadParts,
    quality_gate: gate,
  };
}

/** Synk wrapper uten lenkesjekk — bruk async-varianten ved refresh/ingest. */
export function buildSomeDraftStorageQualityFields(
  input: Parameters<typeof buildSomeDraftStorageQualityFieldsAsync>[0],
): {
  case_key: string | null;
  thread_parts: SomeThreadPart[];
  quality_gate: Record<string, unknown>;
} {
  const canonical: Pick<
    SomeDraftRow,
    'relatedKind' | 'relatedId' | 'generationFingerprint' | 'internalFactReceipt' | 'linkUrl' | 'caseKey'
  > =
    input.draftForCanonical ?? {
      relatedKind: input.relatedKind ?? null,
      relatedId: input.relatedId ?? null,
      generationFingerprint: input.generationFingerprint ?? null,
      internalFactReceipt: input.internalFactReceipt ?? {},
      linkUrl: input.linkUrl ?? null,
      caseKey: null,
    };

  const case_key =
    resolveCanonicalCaseKey(canonical, input.context?.blogSlugToIssueId) ??
    resolveSomeCaseKey({
      relatedKind: input.relatedKind ?? null,
      relatedId: input.relatedId ?? null,
      issueId: input.issueId ?? null,
    });

  const threadParts = input.threadParts ?? [];
  const gate = runSomeQualityGates(
    buildGateInput({
      ...input,
      draftForCanonical: { ...canonical, caseKey: case_key },
    }),
  );

  return {
    case_key,
    thread_parts: threadParts,
    quality_gate: gate,
  };
}