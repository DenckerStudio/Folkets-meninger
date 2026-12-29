import 'server-only';

import { someLengthStatus } from '@/lib/admin/publishing-studio/channels';
import { composeSomeMotorPost } from '@/lib/admin/publishing-studio/some-motor/compose-post';
import { collectSomeMotorCandidates } from '@/lib/admin/publishing-studio/some-motor/collect-candidates';
import {
  AUTO_SOME_CHANNELS,
  readSomeMotorFreshnessConfig,
} from '@/lib/admin/publishing-studio/some-motor/config';
import { threadPartsToPrimaryBody } from '@/lib/admin/publishing-studio/some-motor/compose-thread';
import { composeSomeThreadWithOptionalLlm } from '@/lib/admin/publishing-studio/some-motor/compose-thread-llm';
import { buildBlogSlugToIssueIdMap } from '@/lib/admin/publishing-studio/some-motor/blog-issue-map';
import { runSomeMotorEditorialGuard } from '@/lib/admin/publishing-studio/some-motor/editorial-guard';
import { buildSomeDraftStorageQualityFieldsAsync } from '@/lib/admin/publishing-studio/some-quality-storage';
import { isSomeQualityGatePassed } from '@/lib/admin/publishing-studio/some-motor/quality-gate-pass';
import { evaluateSomeMotorIssueFreshness } from '@/lib/admin/publishing-studio/some-motor/freshness';
import { loadSomeMotorPoliticianSurnameSet } from '@/lib/admin/publishing-studio/some-motor/politician-surnames-loader';
import type {
  SomeMotorAutoSourceKind,
  SomeMotorRunPreview,
  SomeMotorRunResult,
  SomeMotorSkipEntry,
} from '@/lib/admin/publishing-studio/some-motor/types';
import { resolveBlogSafeChannelFingerprint } from '@/lib/admin/publishing-studio/some-motor/generation-fingerprint';
import { checkSakDraftDedupForChannel } from '@/lib/admin/publishing-studio/some-motor/sak-draft-dedupe';
import { isPublishingReadySomeBody } from '@/lib/admin/publishing-studio/some-motor/text-complete';
import { createAutoSomeDraftIfAbsent, listSomeDraftsForAdmin } from '@/lib/admin/publishing-studio/service';

export type RunSomeMotorOptions = {
  sourceKinds?: SomeMotorAutoSourceKind[];
  excludeBlogSlugs?: ReadonlySet<string>;
  /** Ingen lagring i publishing_some_drafts; returnerer forhåndsvisning per kanal. */
  dryRun?: boolean;
};

export async function runSomeMotorGeneration(
  now = new Date(),
  actorUserId: string | null = null,
  options: RunSomeMotorOptions = {},
): Promise<SomeMotorRunResult> {
  const config = readSomeMotorFreshnessConfig();
  const [{ drafts: motorDrafts }, blogSlugToIssueId] = await Promise.all([
    listSomeDraftsForAdmin({ includeRejected: true }),
    buildBlogSlugToIssueIdMap(),
  ]);
  const motorQualityContext = { allDrafts: motorDrafts, blogSlugToIssueId };
  const collected = await collectSomeMotorCandidates(now, config);
  let candidates = collected.candidates;
  const skipped: SomeMotorSkipEntry[] = [...collected.preSkipped];
  if (options.sourceKinds?.length) {
    const allowed = new Set(options.sourceKinds);
    candidates = candidates.filter((c) => allowed.has(c.autoSourceKind));
  }
  if (options.excludeBlogSlugs?.size) {
    const excluded = options.excludeBlogSlugs;
    candidates = candidates.filter(
      (c) => c.autoSourceKind !== 'blog' || !excluded.has(c.relatedId),
    );
  }
  const created: SomeMotorRunResult['created'] = [];
  const previews: SomeMotorRunPreview[] = [];
  const politicianSurnameSet = await loadSomeMotorPoliticianSurnameSet();

  for (const candidate of candidates) {
    if (candidate.issueId) {
      const fresh = await evaluateSomeMotorIssueFreshness({
        issueId: candidate.issueId,
        now,
        config,
      });
      if (!fresh.ok) {
        for (const channel of AUTO_SOME_CHANNELS) {
          skipped.push({
            fingerprint: `${candidate.fingerprint}:${channel}`,
            reason: 'freshness',
            detail: fresh.reason,
          });
        }
        continue;
      }
    }

    for (const channel of AUTO_SOME_CHANNELS) {
      const channelPlan = resolveBlogSafeChannelFingerprint(candidate, channel);
      const sakMilestone = channelPlan.sakMilestone;

      const dedup = channelPlan.usesSakDedup
        ? await checkSakDraftDedupForChannel({
            candidate,
            channel,
            sakMilestone: sakMilestone!,
          })
        : {
            allow: true as const,
            generationFingerprint: channelPlan.generationFingerprint,
          };

      const fingerprint = dedup.generationFingerprint;

      if ('tableMissing' in dedup && dedup.tableMissing) {
        skipped.push({
          fingerprint,
          reason: 'table_missing',
          detail: dedup.detail,
        });
        continue;
      }

      if (!dedup.allow) {
        skipped.push({
          fingerprint,
          reason: 'duplicate',
          detail: dedup.detail,
        });
        continue;
      }

      const linkUrl = candidate.canonicalUrl;

      async function composeAndGuard(skipLlm: boolean) {
        const composed = await composeSomeMotorPost({
          channel,
          linkUrl,
          deterministicTemplate: candidate.suggestedBody,
          llmFactsBlock: candidate.sourceCorpus,
          skipLlm,
        });
        const length = someLengthStatus(channel, composed.composedPreview);
        const guard = runSomeMotorEditorialGuard({
          postText: composed.composedPreview,
          sourceCorpus: candidate.sourceCorpus,
          politicianSurnameSet,
        });
        return { composed, length, guard };
      }

      let { composed, length, guard } = await composeAndGuard(false);

      if (
        composed.copySource === 'ai' &&
        (!guard.ok || !isPublishingReadySomeBody(composed.bodyText))
      ) {
        ({ composed, length, guard } = await composeAndGuard(true));
      }

      if (!composed.bodyText.trim() || !isPublishingReadySomeBody(composed.bodyText)) {
        skipped.push({
          fingerprint,
          reason: 'empty_copy',
          detail: 'Ingen fullstendig setning innen tegnbegrensning.',
        });
        continue;
      }

      if (length.status === 'over') {
        skipped.push({
          fingerprint,
          reason: 'editorial_guard',
          detail: `Teksten er for lang (${length.length}/${length.limit} tegn).`,
        });
        continue;
      }

      if (!guard.ok) {
        skipped.push({
          fingerprint,
          reason: 'editorial_guard',
          detail: guard.reasons.join(' '),
        });
        continue;
      }

      const threadResult = await composeSomeThreadWithOptionalLlm({
        channel,
        corpus: candidate.sourceCorpus,
        lead: composed.bodyText,
        linkUrl: composed.linkUrl,
        hashtags: composed.hashtags,
        generationFingerprint: fingerprint,
        internalFactReceipt: candidate.factReceipt,
        relatedTitle: candidate.relatedTitle,
      });
      if (!threadResult.ok) {
        skipped.push({
          fingerprint,
          reason: 'quality_gate',
          detail: threadResult.flagReason ?? 'Tråden kunne ikke bygges.',
        });
        continue;
      }
      const threadParts = threadResult.parts;
      const threadedBody = threadPartsToPrimaryBody(threadParts) || composed.bodyText;
      const storageQuality = await buildSomeDraftStorageQualityFieldsAsync({
        channel,
        bodyText: threadedBody,
        linkUrl: composed.linkUrl,
        hashtags: composed.hashtags,
        threadParts,
        relatedKind: candidate.relatedKind,
        relatedId: candidate.relatedId,
        relatedTitle: candidate.relatedTitle,
        issueId: candidate.issueId,
        generationFingerprint: dedup.generationFingerprint,
        internalFactReceipt: {
          ...candidate.factReceipt,
          copySource: composed.copySource,
          motorGeneratedAt: now.toISOString(),
          sourceCorpus: candidate.sourceCorpus,
        },
        sourceCorpus: candidate.sourceCorpus,
        context: motorQualityContext,
      });
      if (!isSomeQualityGatePassed(storageQuality.quality_gate)) {
        const reasons = Array.isArray((storageQuality.quality_gate as { reasons?: string[] }).reasons)
          ? (storageQuality.quality_gate as { reasons: string[] }).reasons
          : ['Kvalitetssperre'];
        skipped.push({
          fingerprint,
          reason: 'quality_gate',
          detail: reasons.join(' '),
        });
        continue;
      }

      if (options.dryRun) {
        previews.push({
          fingerprint,
          channel,
          autoSourceKind: candidate.autoSourceKind,
          relatedTitle: candidate.relatedTitle,
          composedPreview: composed.composedPreview,
          bodyText: composed.bodyText,
          copySource: composed.copySource,
          linkUrl: composed.linkUrl,
        });
        continue;
      }

      const inserted = await createAutoSomeDraftIfAbsent(
        {
          channel,
          body_text: threadedBody,
          link_url: composed.linkUrl,
          hashtags: composed.hashtags,
          related_kind: candidate.relatedKind,
          related_id: candidate.relatedId,
          related_title: candidate.relatedTitle,
          generation_fingerprint: dedup.generationFingerprint,
          auto_source_kind: candidate.autoSourceKind,
          internal_fact_receipt: {
            ...candidate.factReceipt,
            copySource: composed.copySource,
            motorGeneratedAt: now.toISOString(),
          },
          case_key: storageQuality.case_key,
          thread_parts: storageQuality.thread_parts,
          quality_gate: storageQuality.quality_gate,
        },
        actorUserId,
      );

      if (inserted.tableMissing) {
        skipped.push({
          fingerprint,
          reason: 'table_missing',
          detail: 'Kunne ikke lagre — tabell mangler.',
        });
        continue;
      }
      if (inserted.status === 'duplicate') {
        skipped.push({
          fingerprint,
          reason: 'duplicate',
          detail: 'Race: utkast opprettet mellom sjekk og insert.',
        });
        continue;
      }
      if (inserted.status !== 'created' || !inserted.draft) {
        skipped.push({
          fingerprint,
          reason: 'insert_failed',
          detail: inserted.error ?? 'Ukjent feil ved lagring.',
        });
        continue;
      }

      created.push({ id: inserted.draft.id, fingerprint, channel });
    }
  }

  return {
    ok: true,
    created,
    skipped,
    channels: [...AUTO_SOME_CHANNELS],
    candidateCount: candidates.length,
    previews: options.dryRun ? previews : undefined,
    dryRun: options.dryRun === true,
  };
}