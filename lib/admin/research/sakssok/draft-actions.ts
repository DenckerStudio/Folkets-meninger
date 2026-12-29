import { sakssokDossierSchema, type SakssokDossier } from '@/lib/admin/research/sakssok/schema';
import { getSakssokDossierById, type SakssokDossierRow } from '@/lib/admin/research/sakssok/service';
import { topicBlogSlugFromTitle } from '@/lib/admin/research/topic-blog-draft-body';
import { createBlogDraft, type CreateBlogDraftInput } from '@/lib/blog/service';
import { normalizeBlogTitle } from '@/lib/blog/text-limits';
import { isValidBlogSlug, normalizeBlogSlug } from '@/lib/blog/slug';
import { getServiceSupabase } from '@/lib/supabase';
import {
  STORTINGET_POLL_NEUTRAL_SUMMARY_MAX,
  STORTINGET_POLL_TITLE_MAX,
} from '@/lib/polls/stortinget-poll-admin';
import type { PollSourceUrl } from '@/lib/polls/types';
import { publicAppSakHref } from '@/lib/admin/public-app-link-urls';

export const SAKSSOK_BLOG_SOURCE_PREFIX = 'sakssok:';

function parseDossier(row: SakssokDossierRow): SakssokDossier | null {
  const parsed = sakssokDossierSchema.safeParse(row.dossier);
  return parsed.success ? parsed.data : null;
}

function dossierToMarkdown(dossier: SakssokDossier, problem: string): string {
  const lines: string[] = [
    `## Status`,
    dossier.status_summary,
    ``,
    `## Gjeldende regulering`,
    dossier.regulation
      ? `${dossier.regulation.reference}\n\n>${dossier.regulation.excerpt}\n\n[Kilde](${dossier.regulation.url}) (${dossier.regulation.date})`
      : 'Ingen lovhenvisning funnet.',
    ``,
    `## Argumenter for`,
    ...dossier.arguments_for.map((c) => `- ${c.text} ([kilde](${c.url}), ${c.date})`),
    ``,
    `## Argumenter mot`,
    ...dossier.arguments_against.map((c) => `- ${c.text} ([kilde](${c.url}), ${c.date})`),
  ];
  if (dossier.missing_counterpart) {
    lines.push('', `**Mangler motpart:** ${dossier.missing_counterpart}`);
  }
  lines.push('', `*Sakssøk: ${problem}*`);
  return lines.join('\n');
}

export async function createSakssokBlogDraft(
  dossierId: string,
): Promise<{ ok: true; slug: string } | { ok: false; error: string }> {
  const row = await getSakssokDossierById(dossierId);
  if (!row || row.status !== 'done') {
    return { ok: false, error: 'Saksmappe er ikke klar' };
  }
  const dossier = parseDossier(row);
  if (!dossier) return { ok: false, error: 'Ugyldig saksmappe' };

  const title = normalizeBlogTitle(row.problem_statement);
  const slugBase = topicBlogSlugFromTitle(title);
  const slug = normalizeBlogSlug(slugBase);
  if (!isValidBlogSlug(slug)) return { ok: false, error: 'Ugyldig slug' };

  const body = dossierToMarkdown(dossier, row.problem_statement);
  const sourceRows: Array<{ label: string; url: string }> = [];
  if (dossier.regulation) {
    sourceRows.push({ label: dossier.regulation.reference, url: dossier.regulation.url });
  }
  for (const claim of [...dossier.arguments_for, ...dossier.arguments_against].slice(0, 8)) {
    sourceRows.push({ label: claim.text.slice(0, 120), url: claim.url });
  }

  const input: CreateBlogDraftInput = {
    title,
    slug,
    body_md: body,
    excerpt: dossier.status_summary.slice(0, 280),
    source_event: `${SAKSSOK_BLOG_SOURCE_PREFIX}${dossierId}`,
    sources: sourceRows,
    fact_receipt: row.fact_receipt ?? undefined,
    ai: { model_family: 'sakssok-dossier', prompt_version: 'v1', generated_at: dossier.generated_at },
  };

  const created = await createBlogDraft(input);
  if (!created.ok) return { ok: false, error: created.error };

  const supabase = getServiceSupabase();
  await supabase
    .from('research_sakssok_dossiers')
    .update({ blog_draft_slug: slug })
    .eq('id', dossierId);

  return { ok: true, slug };
}

export async function createSakssokPollDraft(
  dossierId: string,
): Promise<{ ok: true; pollId: string; issueId: string } | { ok: false; error: string }> {
  const row = await getSakssokDossierById(dossierId);
  if (!row || row.status !== 'done') {
    return { ok: false, error: 'Saksmappe er ikke klar' };
  }
  const dossier = parseDossier(row);
  if (!dossier) return { ok: false, error: 'Ugyldig saksmappe' };

  const issueId = `sakssok-${dossierId.slice(0, 8)}`;
  const title = row.problem_statement.trim().slice(0, STORTINGET_POLL_TITLE_MAX);
  const summary = dossier.status_summary.trim().slice(0, STORTINGET_POLL_NEUTRAL_SUMMARY_MAX);
  if (summary.length < 20) {
    return { ok: false, error: 'Sammendraget er for kort for avstemning' };
  }

  const sourceUrls: PollSourceUrl[] = [
    ...dossier.arguments_for.slice(0, 4),
    ...dossier.arguments_against.slice(0, 4),
  ].map((claim, index) => ({
    label: `Kilde ${index + 1}`,
    url: claim.url,
  }));

  const supabase = getServiceSupabase();
  const { data: existingIssue } = await supabase
    .from('stortinget_issues')
    .select('id')
    .eq('id', issueId)
    .maybeSingle();
  if (!existingIssue) {
    const { error: issueError } = await supabase.from('stortinget_issues').insert({
      id: issueId,
      title,
      summary,
      last_synced_at: new Date().toISOString(),
    });
    if (issueError) return { ok: false, error: 'Kunne ikke opprette sak' };
  }

  if (row.poll_draft_id) {
    return { ok: true, pollId: row.poll_draft_id, issueId };
  }

  const generation_metadata = {
    origin: 'sakssok',
    dossier_id: dossierId,
  };

  const { data, error } = await supabase
    .from('polls')
    .insert({
      track: 'stortinget',
      status: 'draft',
      title,
      neutral_summary: summary,
      source_urls: sourceUrls,
      stortinget_issue_id: issueId,
      generation_metadata,
    })
    .select('id')
    .single();
  if (error) return { ok: false, error: 'Kunne ikke opprette avstemning' };

  const pollId = String(data.id);
  await supabase.from('research_sakssok_dossiers').update({ poll_draft_id: pollId }).eq('id', dossierId);

  return {
    ok: true,
    pollId,
    issueId,
  };
}

export function sakssokDedicatedIssuePublicUrl(issueId: string): string {
  return publicAppSakHref(issueId);
}