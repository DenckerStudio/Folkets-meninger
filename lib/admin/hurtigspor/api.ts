import { verifyOpsSecret } from '@/lib/ops-auth';
import { requireAdmin } from '@/lib/admin/gate';
import {
  listHurtigsporItems,
  loadHurtigsporSettings,
  patchHurtigsporSettings,
  publishHurtigsporItemNow,
  requestStopHurtigsporItem,
  tickHurtigsporHeldItems,
} from '@/lib/admin/hurtigspor/service';
import { runHurtigsporPoll } from '@/lib/admin/hurtigspor/poll';
import type { HurtigsporSettingsRow } from '@/lib/admin/hurtigspor/types';
import { z } from 'zod';

export async function handleHurtigsporCronPollPost(request: Request): Promise<Response> {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) {
    return Response.json({ error: auth.error }, { status: auth.status });
  }
  const result = await runHurtigsporPoll();
  return Response.json({ ok: true, ...result });
}

export async function handleHurtigsporCronTickPost(request: Request): Promise<Response> {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) {
    return Response.json({ error: auth.error }, { status: auth.status });
  }
  const tick = await tickHurtigsporHeldItems();
  return Response.json({ ok: true, ...tick });
}

export async function handleHurtigsporItemsGet(): Promise<Response> {
  await requireAdmin();
  const { items, tableMissing } = await listHurtigsporItems(150);
  const settings = await loadHurtigsporSettings();
  return Response.json({ items, settings, tableMissing });
}

const settingsPatchSchema = z.object({
  shadowMode: z.boolean().optional(),
  killSwitch: z.boolean().optional(),
  holdMinutes: z.number().int().min(0).max(1440).optional(),
  dailyCap: z.number().int().min(0).max(50).optional(),
  quietStartLocal: z.string().optional(),
  quietEndLocal: z.string().optional(),
  pollIntervalMinutes: z.number().int().min(1).max(120).optional(),
});

export async function handleHurtigsporSettingsPatch(request: Request): Promise<Response> {
  await requireAdmin();
  const body = settingsPatchSchema.parse(await request.json());
  const settings = await patchHurtigsporSettings(body as Partial<HurtigsporSettingsRow>);
  return Response.json({ settings });
}

export async function handleHurtigsporStopPost(
  request: Request,
  itemId: string,
): Promise<Response> {
  await requireAdmin();
  const ok = await requestStopHurtigsporItem(itemId);
  return Response.json({ ok });
}

export async function handleHurtigsporPublishNowPost(
  _request: Request,
  itemId: string,
): Promise<Response> {
  await requireAdmin();
  const result = await publishHurtigsporItemNow(itemId);
  return Response.json(result, { status: result.ok ? 200 : 400 });
}