import 'server-only';

import { someLengthStatus } from '@/lib/admin/publishing-studio/channels';
import { composeSomeMotorPost } from '@/lib/admin/publishing-studio/some-motor/compose-post';
import { collectSomeMotorCandidates } from '@/lib/admin/publishing-studio/some-motor/collect-candidates';
import {
  AUTO_SOME_CHANNELS,
  readSomeMotorFreshnessConfig,
} from '@/lib/admin/publishing-studio/some-motor/config';
import { runSomeMotorEditorialGuard } from '@/lib/admin/publishing-studio/some-motor/editorial-guard';
import { evaluateSomeMotorIssueFreshness } from '@/lib/admin/publishing-studio/some-motor/freshness';
import { createShlinkShortUrlSequential } from '@/lib/admin/publishing-studio/some-motor/short-link';
import type { SomeMotorRunResult, SomeMotorSkipEntry } from '@/lib/admin/publishing-studio/some-motor/types';
import {
  createAutoSomeDraftIfAbsent,
  hasActiveSomeDraftFingerprint,
} from '@/lib/admin/publishing-studio/service';

export async function runSomeMotorGeneration(
  now = new Date(),
  actorUserId: string | null = null,
): Promise<SomeMotorRunResult> {
  const config = readSomeMotorFreshnessConfig();
  const candidates = await collectSomeMotorCandidates(now, config);
  const created: SomeMotorRunResult['created'] = [];
  const skipped: SomeMotorSkipEntry[] = [];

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
      const fingerprint = `${candidate.fingerprint}:${channel}`;
      const exists = await hasActiveSomeDraftFingerprint(channel, fingerprint);
      if (exists.tableMissing) {
        skipped.push({
          fingerprint,
          reason: 'table_missing',
          detail: 'Tabellen publishing_some_drafts mangler.',
        });
        continue;
      }
      if (exists.exists) {
        skipped.push({
          fingerprint,
          reason: 'duplicate',
          detail: 'Utkast finnes allerede for samme kanal og kilde.',
        });
        continue;
      }

      let linkUrl = candidate.canonicalUrl;
      const short = await createShlinkShortUrlSequential(linkUrl, {
        tags: ['some', candidate.autoSourceKind],
      });
      if (short.ok) {
        linkUrl = short.shortUrl.shortUrl;
      }

      const composed = await composeSomeMotorPost({
        channel,
        linkUrl,
        deterministicTemplate: candidate.suggestedBody,
        llmFactsBlock: candidate.sourceCorpus,
      });

      if (!composed.bodyText.trim()) {
        skipped.push({ fingerprint, reason: 'empty_copy', detail: 'Tom tekst etter generering.' });
        continue;
      }

      const length = someLengthStatus(channel, composed.composedPreview);
      if (length.status === 'over') {
        skipped.push({
          fingerprint,
          reason: 'editorial_guard',
          detail: `Teksten er for lang (${length.length}/${length.limit} tegn).`,
        });
        continue;
      }

      const guard = runSomeMotorEditorialGuard({
        postText: composed.composedPreview,
        sourceCorpus: candidate.sourceCorpus,
        personNames: [],
        exactDates: [],
      });
      if (!guard.ok) {
        skipped.push({
          fingerprint,
          reason: 'editorial_guard',
          detail: guard.reasons.join(' '),
        });
        continue;
      }

      const inserted = await createAutoSomeDraftIfAbsent(
        {
          channel,
          body_text: composed.bodyText,
          link_url: composed.linkUrl,
          hashtags: composed.hashtags,
          related_kind: candidate.relatedKind,
          related_id: candidate.relatedId,
          related_title: candidate.relatedTitle,
          generation_fingerprint: fingerprint,
          auto_source_kind: candidate.autoSourceKind,
          internal_fact_receipt: {
            ...candidate.factReceipt,
            copySource: composed.copySource,
            motorGeneratedAt: now.toISOString(),
          },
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

  return { ok: true, created, skipped, channels: [...AUTO_SOME_CHANNELS] };
}