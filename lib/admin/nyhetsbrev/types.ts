export const NYHETSBREV_SCHEMA_VERSION = 2 as const;

export type NyhetsbrevBlockId = 'blogg' | 'avstemninger' | 'stortinget' | 'tall';

export type NyhetsbrevItemKind = 'blog' | 'sak' | 'poll' | 'stats' | 'custom';

export type NyhetsbrevDraftItem = {
  id: string;
  kind: NyhetsbrevItemKind;
  blockId: NyhetsbrevBlockId;
  title: string;
  url: string;
  teaser?: string | null;
  /** ISO-dato eller norsk dato-streng — ingen relative uttrykk i visning. */
  eventDate?: string | null;
  meta?: Record<string, string | number | null>;
};

export type NyhetsbrevWeekStats = {
  newUsers: number;
  votesCast: number;
  windowStartIso: string;
  windowEndIso: string;
};

export type NyhetsbrevBlockMeta = {
  id: NyhetsbrevBlockId;
  title: string;
  itemIds: string[];
};

export type NyhetsbrevWeeklySources = {
  schemaVersion: typeof NYHETSBREV_SCHEMA_VERSION;
  windowStartIso: string;
  windowEndIso: string;
  windowLabel: string;
  /** Fredag 08:00 (Oslo) for utkastets uke — brukes ved sendeplanlegging. */
  generationFridayIso: string;
  blocks: NyhetsbrevBlockMeta[];
  stats: NyhetsbrevWeekStats;
  introSource: 'ai' | 'none';
  generator: 'fm-admin-weekly-auto';
  sourceWarnings?: string[];
};

export type NyhetsbrevApproveMode = 'same_day' | 'next_friday';

export type NyhetsbrevSendPlan = {
  scheduledAtIso: string;
  labelNb: string;
  requiresConfirm: boolean;
  approveMode: NyhetsbrevApproveMode;
};