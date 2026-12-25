/** Nettleser nektet avspilling fordi brukergesten utløp (typisk etter treg fetch på mobil). */
export function isAutoplayNotAllowedError(error: unknown): boolean {
  if (error instanceof DOMException && error.name === 'NotAllowedError') {
    return true;
  }
  if (error instanceof Error && error.name === 'NotAllowedError') {
    return true;
  }
  return false;
}