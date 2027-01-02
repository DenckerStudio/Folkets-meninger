import { exportIdFromPublicationUrl } from '@/lib/stortinget-publication-url';

/** Tokens for å matche en publikasjon mot sak.henvisning / titler. */
export function henvisningSearchTokensForPublicationUrl(url: string): string[] {
  const exportId = exportIdFromPublicationUrl(url)?.toLowerCase();
  if (!exportId) return [];
  const tokens = new Set<string>([exportId]);
  const inns = /^inns-(\d{6})-(\d+)([a-z])$/i.exec(exportId);
  if (inns) {
    const yr = inns[1]!;
    const num = inns[2]!;
    const kind = inns[3]!.toUpperCase();
    const session =
      yr.length === 6 ? `${yr.slice(0, 4)}-${yr.slice(4)}` : yr;
    tokens.add(`${num} ${kind}`);
    tokens.add(`innst. ${num} ${kind}`);
    tokens.add(`Innst. ${num} ${kind}`);
    tokens.add(`innst ${num} ${kind}`);
    tokens.add(`(${session})`);
    tokens.add(`Innst. ${num} ${kind} (${session})`);
    tokens.add(`innst. ${num} ${kind} (${session})`);
  }
  const prop = /^prp-(\d{6})-(\d+)([a-z])$/i.exec(exportId);
  if (prop) {
    const num = prop[2]!;
    const kind = prop[3]!.toUpperCase();
    tokens.add(`Prop. ${num} ${kind}`);
    tokens.add(`prop. ${num} ${kind}`);
  }
  return [...tokens];
}

export function sakListingReferencesPublicationUrl(
  henvisning: string | null | undefined,
  publicationUrl: string,
): boolean {
  const hay = (henvisning ?? '').toLowerCase();
  if (!hay.trim()) return false;
  return henvisningSearchTokensForPublicationUrl(publicationUrl).some((token) =>
    hay.includes(token.toLowerCase()),
  );
}