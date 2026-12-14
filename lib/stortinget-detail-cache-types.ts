import type { resolveSakListStatus } from './sak-status';

export type SakIssueMeta = {
  lastUpdatedAt: string | null;
  status: ReturnType<typeof resolveSakListStatus>;
  ferdigbehandlet: boolean | null;
  votingClosesAt: string | null;
  shortTitle: string | null;
};