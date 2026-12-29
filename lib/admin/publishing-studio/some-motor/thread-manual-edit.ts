export function isThreadManuallyEdited(
  receipt: Record<string, unknown> | null | undefined,
): boolean {
  return receipt?.threadManuallyEdited === true;
}

export function withThreadManuallyEdited(
  receipt: Record<string, unknown> | null | undefined,
): Record<string, unknown> {
  return { ...(receipt ?? {}), threadManuallyEdited: true };
}