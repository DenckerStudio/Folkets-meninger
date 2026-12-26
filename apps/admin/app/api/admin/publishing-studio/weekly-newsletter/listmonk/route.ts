import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { createListmonkDraftCampaign } from '@/lib/admin/publishing-studio/weekly-newsletter/listmonk-client';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  name: z.string().min(4).max(200),
  subject: z.string().min(4).max(240),
  body: z.string().min(40),
});

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let parsedJson: unknown;
  try {
    parsedJson = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(parsedJson);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Ugyldig nyhetsbrev-utkast' }, { status: 400 });
  }

  const result = await createListmonkDraftCampaign(parsed.data);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    ok: true,
    campaignId: result.campaignId,
    status: 'draft',
    message: 'Utkast opprettet i Listmonk med status draft — ingenting sendt.',
  });
}