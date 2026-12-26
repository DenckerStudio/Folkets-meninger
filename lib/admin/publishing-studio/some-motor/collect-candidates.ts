import 'server-only';

import { fallbackInsightLabel } from '@/lib/admin/editorial-insight/resolve-page-title-fallback';

function issueIdFromSakPath(path: string): string | null {
  const match = /\/(?:sak|saker)\/([^/]+)/i.exec(path);
  return match?.[1]?.trim() ?? null;
}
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
import type { SomeMotorCandidate } from '@/lib/admin/publishing-studio/some-motor/types';
import { listPublishedBlogPosts } from '@/lib/blog/service';
import { PUBLIC_APP_URL, routes } from '@/lib/routes';
import { listTopSearchQueriesSince } from '@/lib/search/search-query-log.server';
import { getServiceSupabase } from '@/lib/supabase';

function isoDaysAgo(now: Date, days: number): string {
  const d = new Date(now);
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export async function collectSomeMotorCandidates(
  now = new Date(),
  config: SomeMotorFreshnessConfig,
): Promise<SomeMotorCandidate[]> {
  const out: SomeMotorCandidate[] = [];
  const blogCutoff = isoDaysAgo(now, config.blogLookbackDays);
  const debattenCutoff = isoDaysAgo(now, config.debattenLookbackDays);
  const searchSince = new Date(now);
  searchSince.setDate(searchSince.getDate() - 7);

  try {
    const posts = await listPublishedBlogPosts(30);
    for (const post of posts) {
      const publishedAt = post.published_at?.slice(0, 10) ?? '';
      if (publishedAt && publishedAt < blogCutoff) continue;
      const slug = post.slug;
      const url = `${PUBLIC_APP_URL}${routes.bloggPost(slug)}`;
      const corpus = [post.title, post.excerpt ?? '', post.title].join('\n');
      const template = `${post.title} — les mer på Folkets Meninger.`;
      out.push({
        fingerprint: `blog:${slug}`,
        autoSourceKind: 'blog',
        relatedKind: 'blog',
        relatedId: slug,
        relatedTitle: post.title,
        canonicalUrl: url,
        sourceCorpus: corpus,
        suggestedBody: template,
        factReceipt: {
          sources: [{ label: 'Publisert blogg', url }],
          verifiedDates: publishedAt ? [{ label: 'Publisert', value: publishedAt, source: 'blog' }] : [],
        },
        issueId: null,
      });
    }
  } catch {
    // CMS utilgjengelig — hopp over blogg
  }

  const rybbitConfig = readRybbitAdminClientConfigFromEnv();
  if (rybbitConfig) {
    const pages = await fetchRybbitTopPages(rybbitConfig, 7).catch(() => null);
    for (const row of pages?.slice(0, 5) ?? []) {
      const issueId = issueIdFromSakPath(row.path);
      if (!issueId) continue;
      const label = fallbackInsightLabel(row.path) ?? `Sak ${issueId}`;
      const url = `${PUBLIC_APP_URL}${routes.sak(issueId)}`;
      const corpus = `${label}\n${row.path}\n${row.pageviews} sidevisninger siste 7 d`;
      out.push({
        fingerprint: `traffic:${issueId}`,
        autoSourceKind: 'traffic',
        relatedKind: 'sak',
        relatedId: issueId,
        relatedTitle: label,
        canonicalUrl: url,
        sourceCorpus: corpus,
        suggestedBody: `Mange leser om ${label} nå (${row.pageviews.toLocaleString('nb-NO')} visninger på en uke). Hva mener du?`,
        factReceipt: {
          sources: [{ label: 'Rybbit trafikk', url }],
          verifiedNumbers: [
            {
              label: 'Sidevisninger (7 d)',
              value: String(row.pageviews),
              source: row.path,
            },
          ],
        },
        issueId,
      });
    }
  }

  const topSearches = await listTopSearchQueriesSince(searchSince.toISOString(), 8).catch(() => []);
  for (const row of topSearches.slice(0, 3)) {
    const query = row.query.trim();
    if (!query || query.length < 3) continue;
    const searchUrl = `${PUBLIC_APP_URL}${routes.tverrsok}?q=${encodeURIComponent(query)}`;
    const corpus = `Søk: ${query}\nAntall: ${row.count}`;
    out.push({
      fingerprint: `search:${query.toLowerCase()}`,
      autoSourceKind: 'search',
      relatedKind: 'search',
      relatedId: query,
      relatedTitle: query,
      canonicalUrl: searchUrl,
      sourceCorpus: corpus,
      suggestedBody: `Flere søker etter «${query}» på Folkets Meninger — se hva som finnes.`,
      factReceipt: {
        sources: [{ label: 'Anonyme søk (search_query_logs)', url: searchUrl }],
        verifiedNumbers: [
          { label: 'Antall søk (7 d)', value: String(row.count), source: 'search_query_logs' },
        ],
      },
      issueId: null,
    });
  }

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

  return out;
}