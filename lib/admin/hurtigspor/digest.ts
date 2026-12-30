import { computeLeadLagSeconds } from '@/lib/admin/hurtigspor/media-lag';
import type { HurtigsporItemRow, HurtigsporSettingsRow } from '@/lib/admin/hurtigspor/types';
import { notifyAdmin } from '@/lib/admin/notifications/notify';
import { osloTodayDateString } from '@/lib/admin/hurtigspor/service-logic';

export async function maybeSendShadowDigest(params: {
  settings: HurtigsporSettingsRow;
  items: HurtigsporItemRow[];
  nowMs?: number;
  patchLastDigest: (day: string) => Promise<void>;
}): Promise<boolean> {
  const nowMs = params.nowMs ?? Date.now();
  if (!params.settings.shadowMode || params.settings.killSwitch) return false;

  const today = osloTodayDateString(nowMs);
  if (params.settings.lastDigestNotifiedOn === today) return false;

  const sinceMs = nowMs - 24 * 60 * 60_000;
  const recent = params.items.filter((i) => {
    const t = Date.parse(i.earliestDetectedAt);
    return Number.isFinite(t) && t >= sinceMs;
  });
  if (recent.length === 0) return false;

  const lines = recent.slice(0, 12).map((item) => {
    const title = item.generatedContent?.blogTitle ?? item.sourceDocument.title;
    const lag = item.mediaBenchmarks
      .map((b) => computeLeadLagSeconds(item.earliestDetectedAt, b.publishedAtIso))
      .find((v) => v !== null);
    const lagText = lag === undefined || lag === null ? 'ukjent lag' : `${lag >= 0 ? '+' : ''}${lag}s`;
    return `• ${title.slice(0, 70)} (${item.pipelineState}, ${lagText})`;
  });

  await notifyAdmin({
    type: 'approval',
    severity: 'info',
    title: `Hurtigspor skygge — ${recent.length} oppdaget siste døgn`,
    body: lines.join('\n'),
    url: '/dashboard/admin/innhold/hurtigspor',
  });

  await params.patchLastDigest(today);
  return true;
}