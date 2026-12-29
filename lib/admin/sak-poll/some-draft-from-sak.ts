import 'server-only';

import { godkjenningHref } from '@/lib/admin/hub-routes';
import { buildPollThresholdFactReceipt } from '@/lib/admin/poll-threshold/internal-fact-receipt';
import { composeSomeMotorPost } from '@/lib/admin/publishing-studio/some-motor/compose-post';
import { buildSomeMotorIssueCorpus } from '@/lib/admin/publishing-studio/some-motor/issue-corpus';
import {
  createAutoSomeDraftIfAbsent,
  findSomeDraftByGenerationFingerprint,
} from '@/lib/admin/publishing-studio/service';
import { publiseringsstudioSomeDraftHref } from '@/lib/admin/publishing-studio/navigation';
import { editorialQueueItemKey } from '@/lib/admin/redaksjonspult/types';
import { PUBLIC_APP_URL, routes } from '@/lib/routes';
import { getServiceSupabase } from '@/lib/supabase';

export type SakSomeDraftResult =
  | {
      ok: true;
      created: boolean;
      draftId: string;
      godkjenningUrl: string;
      adminUrl: string;
      message: string;
    }
  | { ok: false; status: number; error: string };

export async function createSakSomeDraftForAdmin(args: {
  issueId: string;
  sakTitle: string;
  adminUserId: string;
}): Promise<SakSomeDraftResult> {
  const issueId = args.issueId.trim();
  if (!issueId) {
    return { ok: false, status: 400, error: 'Mangler saks-id.' };
  }

  const fingerprint = `admin-sak-detail:${issueId}`;
  const existing = await findSomeDraftByGenerationFingerprint('bluesky', fingerprint);
  if (existing) {
    const key = editorialQueueItemKey('some-utkast', existing.id);
    return {
      ok: true,
      created: false,
      draftId: existing.id,
      godkjenningUrl: godkjenningHref('publisering', { item: key }),
      adminUrl: publiseringsstudioSomeDraftHref(existing.id),
      message: 'SoMe-utkastet finnes allerede i køen.',
    };
  }

  const service = getServiceSupabase();
  const { data: issueRow, error } = await service
    .from('stortinget_issues')
    .select('id, title, summary, detail_json, voting_closes_at, ferdigbehandlet')
    .eq('id', issueId)
    .maybeSingle();

  if (error || !issueRow) {
    return { ok: false, status: 404, error: 'Fant ikke saken i databasen.' };
  }

  const corpus = await buildSomeMotorIssueCorpus({
    id: String(issueRow.id),
    title: typeof issueRow.title === 'string' ? issueRow.title : args.sakTitle,
    summary: typeof issueRow.summary === 'string' ? issueRow.summary : null,
    detail_json: issueRow.detail_json,
    voting_closes_at: issueRow.voting_closes_at as string | null | undefined,
    ferdigbehandlet: issueRow.ferdigbehandlet as boolean | null | undefined,
  });

  const linkUrl = `${PUBLIC_APP_URL}${routes.sak(issueId)}`;
  const composed = await composeSomeMotorPost({
    channel: 'bluesky',
    linkUrl,
    deterministicTemplate: corpus.suggestedLead,
    llmFactsBlock: corpus.corpus,
  });

  const nowIso = new Date().toISOString();
  const factReceipt = buildPollThresholdFactReceipt({
    candidateId: fingerprint,
    researchTopicId: issueId,
    issueId,
    deterministic: { source: 'sak_detail', title: args.sakTitle },
    sources: [{ label: 'Saksside', url: linkUrl }],
    ai: { aiUsed: composed.copySource === 'ai' },
    generatedAt: nowIso,
  });

  const inserted = await createAutoSomeDraftIfAbsent(
    {
      channel: 'bluesky',
      body_text: composed.bodyText,
      link_url: linkUrl,
      hashtags: composed.hashtags,
      related_kind: 'sak',
      related_id: issueId,
      related_title: args.sakTitle,
      generation_fingerprint: fingerprint,
      auto_source_kind: 'stortinget_activity',
      internal_fact_receipt: {
        schema: 'fm-admin-sak-some-draft-v1',
        text: factReceipt,
      },
    },
    args.adminUserId,
  );

  if (inserted.status === 'duplicate' && inserted.draft) {
    const key = editorialQueueItemKey('some-utkast', inserted.draft.id);
    return {
      ok: true,
      created: false,
      draftId: inserted.draft.id,
      godkjenningUrl: godkjenningHref('publisering', { item: key }),
      adminUrl: publiseringsstudioSomeDraftHref(inserted.draft.id),
      message: 'SoMe-utkastet finnes allerede i køen.',
    };
  }

  if (inserted.status === 'error' || !inserted.draft) {
    return {
      ok: false,
      status: inserted.tableMissing ? 503 : 500,
      error: inserted.error ?? 'Kunne ikke lagre SoMe-utkast.',
    };
  }

  const key = editorialQueueItemKey('some-utkast', inserted.draft.id);
  return {
    ok: true,
    created: true,
    draftId: inserted.draft.id,
    godkjenningUrl: godkjenningHref('publisering', { item: key }),
    adminUrl: publiseringsstudioSomeDraftHref(inserted.draft.id),
    message: 'SoMe-utkast er lagt i utkastkøen til godkjenning.',
  };
}