export const ADMIN_COMMAND_SEARCH_MIN_CHARS = 2;
export const ADMIN_COMMAND_SEARCH_MAX_CHARS = 80;
export const ADMIN_COMMAND_SEARCH_LIMIT_PER_GROUP = 6;

export type AdminCommandSearchGroupId =
  | 'side'
  | 'handling'
  | 'sak'
  | 'utkast'
  | 'bruker'
  | 'begrep'
  | 'minne';

export type AdminCommandSearchHit = {
  id: string;
  group: AdminCommandSearchGroupId;
  title: string;
  subtitle: string | null;
  href: string;
};

export type AdminCommandSearchSourceError = {
  source: AdminCommandSearchGroupId | 'saker' | 'utkast' | 'brukere' | 'begreper' | 'hindsight';
  message: string;
};

export type AdminCommandSearchResponse = {
  query: string;
  hits: AdminCommandSearchHit[];
  errors: AdminCommandSearchSourceError[];
  /** Hele søkeforespørselen feilet (ikke bare enkeltkilder). */
  fatalError?: string;
};

export type AdminCommandQuickActionId =
  | 'shlink-open'
  | 'weekly-newsletter-draft'
  | 'revalidate-home';

export type AdminCommandActionResult =
  | { ok: true; message: string; href?: string }
  | { ok: false; error: string; status: number };