/**
 * Norske statusetiketter for drift-visning (samme ord som Datakilder der det passer).
 */

const N8N_RUN_STATUS_NB: Record<string, string> = {
  success: 'Vellykket',
  error: 'Feilet',
  running: 'Kjører',
  waiting: 'Venter',
  canceled: 'Avbrutt',
  cancelled: 'Avbrutt',
  crashed: 'Krasjet',
  new: 'Ny',
};

export function formatN8nExecutionStatusLabel(status: string | null | undefined): string {
  const key = status?.trim().toLowerCase() ?? '';
  if (!key) return 'Ukjent';
  const raw = status?.trim() ?? '';
  return N8N_RUN_STATUS_NB[key] ?? (raw || 'Ukjent');
}

export function formatDriftServiceAvailabilityLabel(args: {
  configured: boolean;
  available: boolean;
  latencyMs?: number | null;
}): string {
  if (!args.configured) return 'Ikke konfigurert';
  if (!args.available) return 'Nede';
  if (args.latencyMs != null && Number.isFinite(args.latencyMs)) {
    return `Oppe · ${Math.round(args.latencyMs)} ms`;
  }
  return 'Oppe';
}