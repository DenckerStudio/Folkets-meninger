const STATUS_LABELS: Record<string, string> = {
  draft: 'Utkast',
  inProgress: 'Pågår',
  paused: 'Pauset',
  completed: 'Avsluttet',
};

export function formbricksSurveyStatusLabel(status: string | null | undefined): string {
  const key = status?.trim();
  if (!key) return 'Ukjent';
  return STATUS_LABELS[key] ?? key;
}