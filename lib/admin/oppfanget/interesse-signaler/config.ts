export const DEFAULT_N8N_INTERESSE_AGGREGAT_TABLE_ID = 'SQxu00AkAK9GB2O4';

/** n8n data table for folkets_interesse_aggregat (overridable without redeploy). */
export function readInteresseAggregatTableId(): string {
  const fromEnv = process.env.N8N_INTERESSE_AGGREGAT_TABLE_ID?.trim();
  return fromEnv || DEFAULT_N8N_INTERESSE_AGGREGAT_TABLE_ID;
}

export const INTERESSE_SIGNAL_FETCH_LIMIT = 250;

export const INTERESSE_SIGNAL_MAX_FETCH_PAGES = 4;

export const INTERESSE_SIGNAL_STALE_AFTER_HOURS = 13;

export const INTERESSE_SIGNAL_DEFAULT_NOTE =
  'Interessesignal, ikke offentlig mening';