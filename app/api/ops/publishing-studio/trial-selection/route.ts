import { verifyOpsSecret } from '@/lib/ops-auth';
import {
  buildTrialCandidatesFromDrafts,
  selectTrialPicksWithLocalAi,
} from '@/lib/admin/publishing-studio/some-motor/trial-selection';
import { listSomeDraftsForAdmin } from '@/lib/admin/publishing-studio/service';
import { getServiceSupabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { drafts, tableMissing } = await listSomeDraftsForAdmin();
  if (tableMissing) {
    return Response.json({ error: 'Tabellen publishing_some_drafts mangler.' }, { status: 503 });
  }

  const passing = new Set(
    drafts
      .filter((d) => {
        const gate = d.qualityGate as { ok?: boolean };
        return gate?.ok !== false;
      })
      .map((d) => d.caseKey)
      .filter((k): k is string => Boolean(k?.trim())),
  );

  const candidates = buildTrialCandidatesFromDrafts(drafts, passing);
  const selection = await selectTrialPicksWithLocalAi({ candidates });

  const service = getServiceSupabase();
  const { error } = await service.from('publishing_some_trial_picks').upsert(
    {
      pick_date: selection.pickDate,
      case_key: selection.selected[0]?.caseKey ?? null,
      draft_ids: selection.selected.flatMap((s) => s.draftIds),
      channels: [
        ...new Set(
          selection.selected.flatMap((s) => {
            const draft = drafts.find((d) => s.draftIds.includes(d.id));
            return draft ? [draft.channel] : [];
          }),
        ),
      ],
      reason:
        selection.selected.map((s) => `${s.caseKey}: ${s.reason}`).join('\n') ||
        selection.skippedReason ||
        '',
      score: { selectedCount: selection.selected.length },
      log: selection.log,
    },
    { onConflict: 'pick_date' },
  );

  if (error && error.code !== '42P01') {
    return Response.json({ error: 'Kunne ikke lagre prøveutvalg.' }, { status: 500 });
  }

  return Response.json({
    ok: true,
    selection,
    tableMissing: error?.code === '42P01',
  });
}