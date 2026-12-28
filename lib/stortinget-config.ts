export const STORTINGET_ACTIVE_SESSION_ID =
  process.env.STORTINGET_SESSION_ID || process.env.NEXT_PUBLIC_STORTINGET_SESSION_ID || '2025-2026';

/** Nyeste stortingsperiode for dokumentindeks (kan ligge foran aktiv sesjon i env). */
export const STORTINGET_LATEST_SESSION_ID =
  process.env.STORTINGET_LATEST_SESSION_ID || '2026-2027';

export const STORTINGET_ACTIVE_PERIODE_ID =
  process.env.STORTINGET_PERIODE_ID || process.env.NEXT_PUBLIC_STORTINGET_PERIODE_ID || '2025-2029';

