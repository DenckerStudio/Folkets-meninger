import { weeklyNewsletterOpsIngestSchema } from '@/lib/admin/publishing-studio/schemas';
import { ingestWeeklyNewsletterFromOps } from '@/lib/admin/publishing-studio/service';

type JsonBody = Record<string, unknown>;

async function parseJson(request: Request): Promise<{ ok: true; data: unknown } | { ok: false }> {
  try {
    return { ok: true, data: await request.json() };
  } catch {
    return { ok: false };
  }
}

export async function handleWeeklyNewsletterOpsIngestPost(
  request: Request,
): Promise<{ status: number; body: JsonBody }> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return { status: 503, body: { error: 'Utkastlagring er ikke konfigurert i dette miljøet.' } };
  }

  const parsedJson = await parseJson(request);
  if (!parsedJson.ok) {
    return { status: 400, body: { error: 'Ugyldig JSON' } };
  }

  const parsed = weeklyNewsletterOpsIngestSchema.safeParse(parsedJson.data);
  if (!parsed.success) {
    return { status: 400, body: { error: 'Ugyldig nyhetsbrev-payload fra n8n' } };
  }

  const body = parsed.data;
  const result = await ingestWeeklyNewsletterFromOps({
    name: body.name,
    subject: body.subject,
    preheader: body.preheader,
    bodyHtml: body.body_html,
    weeklySources: body.weekly_sources ?? {},
    internalFactReceipt: body.internal_fact_receipt,
    weekKey: body.week_key,
  });

  if (result.tableMissing) {
    return {
      status: 503,
      body: { error: 'Database-tabellen for nyhetsbrev-utkast mangler ennå.' },
    };
  }

  if (result.status === 'error' || !result.draft) {
    return { status: 500, body: { error: result.error ?? 'Kunne ikke lagre nyhetsbrev-utkastet.' } };
  }

  const duplicate = result.status === 'duplicate';
  return {
    status: duplicate ? 200 : 201,
    body: {
      ok: true,
      duplicate,
      newsletter_draft_id: result.draft.id,
      workflow_status: result.draft.workflowStatus,
      week_key: body.week_key,
    },
  };
}