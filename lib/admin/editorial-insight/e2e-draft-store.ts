import { godkjenningHref } from '@/lib/admin/hub-routes';
import type { InsightQuickDraftChannel } from '@/lib/admin/editorial-insight/one-click-drafts';

type E2eInsightDraftRow = {
  key: string;
  channel: InsightQuickDraftChannel;
  godkjenningUrl: string;
};

const store = new Map<string, E2eInsightDraftRow>();

function storeKey(key: string, channel: InsightQuickDraftChannel): string {
  return `${channel}::${key}`;
}

export function e2eResetInsightDrafts(): void {
  store.clear();
}

export function e2eFindInsightDraft(
  key: string,
  channel: InsightQuickDraftChannel,
): E2eInsightDraftRow | null {
  return store.get(storeKey(key, channel)) ?? null;
}

export function e2eRecordInsightDraft(args: {
  key: string;
  channel: InsightQuickDraftChannel;
}): E2eInsightDraftRow {
  const godkjenningUrl =
    args.channel === 'poll'
      ? godkjenningHref('avstemningsutkast', { id: `e2e-poll-${args.key}` })
      : args.channel === 'some'
        ? godkjenningHref('blogg-redaksjon')
        : godkjenningHref('blogginnlegg', { id: `e2e-blog-${args.key}` });
  const row: E2eInsightDraftRow = {
    key: args.key,
    channel: args.channel,
    godkjenningUrl,
  };
  store.set(storeKey(args.key, args.channel), row);
  return row;
}

export function e2eInsightDraftCount(): number {
  return store.size;
}