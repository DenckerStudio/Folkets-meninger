import 'server-only';

import {
  fetchRybbitTopPages,
  readRybbitAdminClientConfigFromEnv,
} from '@/lib/admin/analytics/rybbit-admin-client.shared';
import { listOrdVsHandlingDraftsForAdmin } from '@/lib/admin/ord-vs-handling/service';
import { validateOrdVsHandlingForm } from '@/lib/admin/ord-vs-handling/validation';
import {
  isOrdVsHandlingVoteVerified,
  ordVsHandlingVotePositionLabel,
} from '@/lib/admin/ord-vs-handling/vote-verification';
import type { SomeMotorFreshnessConfig } from '@/lib/admin/publishing-studio/some-motor/config';
import { buildCorpusMapForIssueIds } from '@/lib/admin/publishing-studio/some-motor/issue-corpus';
import { buildSomeMotorSearchCandidates } from '@/lib/admin/publishing-studio/some-motor/search-candidates';
import { dedupeSomeMotorCandidatesByIssue } from '@/lib/admin/publishing-studio/some-motor/dedupe-candidates';
import { buildSomeMotorStortingetActivityCandidates } from '@/lib/admin/publishing-studio/some-motor/stortinget-activity-candidates';
import type { SomeMotorCandidate, SomeMotorSkipEntry } from '@/lib/admin/publishing-studio/some-motor/types';
import { buildBlogSomeBundle, isVagueSomeBody } from '@/lib/admin/publishing-studio/some-motor/blog-some-corpus';
import { listPublishedBlogPosts } from '@/lib/blog/service';
import { PUBLIC_APP_URL, routes } from '@/lib/routes';
import { getServiceSupabase } from '@/lib/supabase';
import { fallbackInsightLabel } from '@/lib/admin/editorial-insight/resolve-page-title-fallback';

function issueIdFromSakPath(path: string): string | null {
  const match = /\/(?:sak|saker)\/([^/]+)/i.exec(path);
  return match?.[1]?.trim() ?? null;
}

function isoDaysAgo(now: Date, days: number): string {
  const d = new Date(now);
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export type SomeMotorCollectResult = {
  candidates: SomeMotorCandidate[];
  preSkipped: SomeMotorSkipEntry[];
};

export async function collectSomeMotorCandidates(
  now = new Date(),
  config: SomeMotorFreshnessConfig,
): Promise<SomeMotorCollectResult> {
  const out: SomeMotorCandidate[] = [];
  const preSkipped: SomeMotorSkipEntry[] = [];
  const blogCutoff = isoDaysAgo(now, config.blogLookbackDays);
  const debattenCutoff = isoDaysAgo(now, config.debattenLookbackDays);
  const searchSince = new Date(now);
  searchSince.setDate(searchSince.getDate() - 7);
  const trafficPeriodEnd = now.toISOString().slice(0, 10);
  const trafficPeriodStart = isoDaysAgo(now, 7);

  try {
    const posts = await listPublishedBlogPosts(30);
    for (const post of posts) {
      const publishedAt = post.published_at?.slice(0, 10) ?? '';
      if (publishedAt && publishedAt < blogCutoff) continue;
      const slug = post.slug;
      const fingerprint = `blog:${slug}`;
      const bundle = buildBlogSomeBundle(post);
      if (!bundle.ok) {
        preSkipped.push({
          fingerprint,
          reason: 'blog_insufficient',
          detail: bundle.reason,
        });
        continue;
      }

      let sourceCorpus = bundle.sourceCorpus;
      let suggestedBody = bundle.suggestedBody;
      const relatedSakId = post.related_sak_ids?.[0]?.trim() ?? null;

      if (relatedSakId) {
        const corpusById = await buildCorpusMapForIssueIds([relatedSakId]);
        const enriched = corpusById.get(relatedSakId);
        if (enriched) {
          sourceCorpus = `${bundle.sourceCorpus}\n\n${enriched.corpus}`;
          if (isVagueSomeBody(suggestedBody, post.title) && enriched.suggestedLead) {
            suggestedBody = enriched.suggestedLead;
          }
        }
      }

      if (isVagueSomeBody(suggestedBody, post.title)) {
        preSkipped.push({
          fingerprint,
          reason: 'blog_insufficient',
          detail: 'Bloggutkastet ville blitt for vagt for publisering.',
        });
        continue;
      }

      const url = `${PUBLIC_APP_URL}${routes.bloggPost(slug)}`;
      out.push({
        fingerprint,
        autoSourceKind: 'blog',
        relatedKind: 'blog',
        relatedId: slug,
        relatedTitle: post.title,
        canonicalUrl: url,
        sourceCorpus,
        suggestedBody,
        factReceipt: {
          sources: [{ label: 'Publisert blogg', url }],
          verifiedDates: publishedAt ? [{ label: 'Publisert', value: publishedAt, source: 'blog' }] : [],
          ...(relatedSakId ? { relatedStortingetIssueId: relatedSakId } : {}),
        },
        issueId: null,
      });
    }
  } catch {
    // CMS utilgjengelig — hopp over blogg
  }

  const activityCandidates = await buildSomeMotorStortingetActivityCandidates(now, config).catch(
    () => [],
  );
  out.push(...activityCandidates);

  const rybbitConfig = readRybbitAdminClientConfigFromEnv();
  const trafficRows: Array<{ issueId: string; path: string; pageviews: number }> = [];
  if (rybbitConfig) {
    const pages = await fetchRybbitTopPages(rybbitConfig, 7).catch(() => null);
    for (const row of pages?.slice(0, 5) ?? []) {
      const issueId = issueIdFromSakPath(row.path);
      if (!issueId) continue;
      trafficRows.push({ issueId, path: row.path, pageviews: row.pageviews });
    }
  }

  if (trafficRows.length > 0) {
    const trafficPeriodLabel = `${trafficPeriodStart}–${trafficPeriodEnd}`;
    const extras = new Map(
      trafficRows.map((row) => [
        row.issueId,
        { trafficPageviews: row.pageviews, trafficPeriodLabel },
      ]),
    );
    const corpusById = await buildCorpusMapForIssueIds(
      trafficRows.map((r) => r.issueId),
      extras,
    );
    for (const row of trafficRows) {
      const enriched = corpusById.get(row.issueId);
      const label = enriched?.title || fallbackInsightLabel(row.path) || `Sak ${row.issueId}`;
      const url = `${PUBLIC_APP_URL}${routes.sak(row.issueId)}`;
      const trafficNote = `${row.pageviews.toLocaleString('nb-NO')} sidevisninger ${trafficPeriodLabel}`;
      const corpus = enriched
        ? `${enriched.corpus}\nTrafikk: ${trafficNote}`
        : `${label}\n${row.path}\n${trafficNote}`;
      const suggestedBody =
        enriched?.suggestedLead ||
        `${label} — ${trafficNote} på Folkets Meninger.`;
      const sakMilestone = enriched?.sakMilestone ?? 'interest';
      out.push({
        fingerprint: `sak:${row.issueId}:${sakMilestone}`,
        autoSourceKind: 'traffic',
        relatedKind: 'sak',
        relatedId: row.issueId,
        relatedTitle: label,
        canonicalUrl: url,
        sourceCorpus: corpus,
        suggestedBody,
        factReceipt: {
          sources: [{ label: 'Rybbit trafikk + Stortinget', url }],
          verifiedNumbers: [
            {
              label: `Sidevisninger (${trafficPeriodLabel})`,
              value: String(row.pageviews),
              source: row.path,
            },
          ],
          sakMilestone,
        },
        issueId: row.issueId,
        sakMilestone,
      });
    }
  }

  const searchCandidates = await buildSomeMotorSearchCandidates(searchSince.toISOString(), {
    start: trafficPeriodStart,
    end: trafficPeriodEnd,
  }).catch(() => []);
  out.push(...searchCandidates);

  const { drafts: ordDrafts } = await listOrdVsHandlingDraftsForAdmin();
  for (const draft of ordDrafts) {
    if (draft.workflowStatus === 'avvist') continue;
    if (!isOrdVsHandlingVoteVerified(draft.formPayload.stortingetVote.position)) continue;
    const validation = validateOrdVsHandlingForm(draft.formPayload);
    if (!validation.ok) continue;
    const payload = draft.formPayload;
    const issueId = payload.stortingetVote.issueId;
    const url = `${PUBLIC_APP_URL}${routes.sak(issueId)}`;
    const corpus = [
      draft.workingTitle,
      payload.statement.summary,
      payload.statement.date,
      payload.stortingetVote.date,
      ordVsHandlingVotePositionLabel(payload.stortingetVote.position),
      payload.counterpart.mode,
    ].join('\n');
    out.push({
      fingerprint: `ord:${draft.id}`,
      autoSourceKind: 'ord_vs_handling',
      relatedKind: 'ord_vs_handling',
      relatedId: draft.id,
      relatedTitle: draft.workingTitle,
      canonicalUrl: url,
      sourceCorpus: corpus,
      suggestedBody: `${draft.workingTitle} — stemte ${ordVsHandlingVotePositionLabel(payload.stortingetVote.position).toLowerCase()} i Stortinget ${payload.stortingetVote.date}.`,
      factReceipt: {
        ...draft.internalFactReceipt,
        sources: [
          ...(Array.isArray(draft.internalFactReceipt.sources)
            ? (draft.internalFactReceipt.sources as unknown[])
            : []),
          { label: 'Ord vs. handling (fm-admin)', url: payload.statement.primarySourceUrl },
        ],
      },
      issueId,
    });
  }

  const service = getServiceSupabase();
  const media = await service
    .from('politician_media_appearances')
    .select('id, episode_title, air_date, topic, summary_stance, source_url, source')
    .gte('air_date', debattenCutoff)
    .order('air_date', { ascending: false })
    .limit(8);

  if (!media.error && Array.isArray(media.data)) {
    for (const row of media.data) {
      const id = typeof row.id === 'string' ? row.id : String(row.id ?? '');
      const airDate = typeof row.air_date === 'string' ? row.air_date : '';
      const source = typeof row.source === 'string' ? row.source : '';
      if (source && !/nrk/i.test(source)) continue;
      const topic = typeof row.topic === 'string' ? row.topic.trim() : '';
      const episodeTitle = typeof row.episode_title === 'string' ? row.episode_title.trim() : '';
      const summaryStance =
        typeof row.summary_stance === 'string' ? row.summary_stance.trim() : '';
      const sourceUrl = typeof row.source_url === 'string' ? row.source_url.trim() : '';
      if (!id || !airDate || !topic) continue;
      const corpus = [episodeTitle, airDate, topic, summaryStance].join('\n');
      out.push({
        fingerprint: `debatten:${id}`,
        autoSourceKind: 'debatten',
        relatedKind: 'debatten',
        relatedId: id,
        relatedTitle: episodeTitle || topic,
        canonicalUrl: sourceUrl || `${PUBLIC_APP_URL}${routes.blogg}`,
        sourceCorpus: corpus,
        suggestedBody: `Etter NRK Debatten (${airDate}): ${topic}. Les hva dokumentene viser på Folkets Meninger.`,
        factReceipt: {
          sources: sourceUrl ? [{ label: 'NRK Debatten', url: sourceUrl }] : [],
          verifiedDates: [{ label: 'Sendt', value: airDate, source: 'politician_media_appearances' }],
        },
        issueId: null,
      });
    }
  }

  return { candidates: dedupeSomeMotorCandidatesByIssue(out), preSkipped };
}