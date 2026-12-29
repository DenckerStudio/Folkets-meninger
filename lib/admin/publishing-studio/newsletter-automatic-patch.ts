/** Automatiske nyhetsbrev-skrivinger bruker null updated_by (kolonnen er nullable uuid). */
export function automaticNewsletterUpdatedBy(actorUserId: string | null | undefined): string | null {
  const trimmed = actorUserId?.trim();
  return trimmed ? trimmed : null;
}