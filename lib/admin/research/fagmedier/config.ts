const DEFAULT_FAGMEDIER_TABLE_NAME = 'folkets_fagmedier';
const DEFAULT_FAGMEDIER_STATUS_TABLE_NAME = 'folkets_fagmedier_status';
export const DEFAULT_N8N_FAGMEDIER_TABLE_ID = 'grzDP52Pw89CNYaT';
export const DEFAULT_N8N_FAGMEDIER_STATUS_TABLE_ID = 'LvvkiNQs4ZrDrgYb';
export const RSS_HEADLINES_TABLE_ID = 'IecW86dQt72a99yy';

/** Side-størrelse mot n8n data table (ca. 1700+ rader i folkets_fagmedier). */
export const FAGMEDIER_N8N_PAGE_SIZE = 100;

/** Øvre grense på antall sider per full innlesing (sikkerhet). */
export const FAGMEDIER_N8N_MAX_PAGES = 30;

export function readFagmedierTableName(): string {
  return process.env.N8N_FAGMEDIER_TABLE_NAME?.trim() || DEFAULT_FAGMEDIER_TABLE_NAME;
}

export function readFagmedierStatusTableName(): string {
  return (
    process.env.N8N_FAGMEDIER_STATUS_TABLE_NAME?.trim() || DEFAULT_FAGMEDIER_STATUS_TABLE_NAME
  );
}

export function readFagmedierTableId(): string {
  const fromEnv = process.env.N8N_FAGMEDIER_TABLE_ID?.trim();
  return fromEnv || DEFAULT_N8N_FAGMEDIER_TABLE_ID;
}

export function readFagmedierStatusTableId(): string {
  const fromEnv = process.env.N8N_FAGMEDIER_STATUS_TABLE_ID?.trim();
  return fromEnv || DEFAULT_N8N_FAGMEDIER_STATUS_TABLE_ID;
}

export const FAGMEDIER_KILDE_TYPES = ['fagmedium', 'etat', 'interesseorganisasjon'] as const;
export type FagmedierKildetype = (typeof FAGMEDIER_KILDE_TYPES)[number];

export function fagmedierKildetypeLabel(value: FagmedierKildetype): string {
  switch (value) {
    case 'fagmedium':
      return 'Fagmedium';
    case 'etat':
      return 'Etat';
    case 'interesseorganisasjon':
      return 'Interesseorganisasjon';
    default: {
      const _never: never = value;
      return _never;
    }
  }
}