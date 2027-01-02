import type { ParsedEditorialFactReceipt } from './fact-receipt-display';

type SourceLink = { label: string; url: string };

export function normalizeAttachedWebLink(url: string): string | null {
  try {
    const value = url.trim();
    if (!/^https?:\/\//i.test(value)) return null;
    const parsed = new URL(value);
    if (!parsed.hostname || parsed.username || parsed.password) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

function countWebLinks(urls: string[]): number {
  const valid = new Set(urls.map(normalizeAttachedWebLink).filter((url): url is string => url !== null));
  return valid.size;
}

/** Keep original raw receipt available separately; only real HTTP(S) links are clickable. */
export function filterBlogEvidenceLinks(parsed: ParsedEditorialFactReceipt, sourceLinks: SourceLink[]) {
  const filteredSources = sourceLinks.filter(({ url }) => normalizeAttachedWebLink(url) !== null);
  const filteredReceipt: ParsedEditorialFactReceipt = parsed.kind === 'structured'
    ? { ...parsed, sources: parsed.sources.filter(({ url }) => normalizeAttachedWebLink(url) !== null) }
    : parsed.kind === 'plain'
      ? { ...parsed, extractedUrls: parsed.extractedUrls.filter((url) => normalizeAttachedWebLink(url) !== null) }
      : parsed;
  return { sourceLinks: filteredSources, parsed: filteredReceipt };
}

/** Describes attached evidence, never whether its claims are true. No I/O. */
export function summarizeBlogEvidence(parsed: ParsedEditorialFactReceipt, sourceLinks: SourceLink[]) {
  const receiptLinks = parsed.kind === 'structured'
    ? parsed.sources.map(({ url }) => url)
    : parsed.kind === 'plain' ? parsed.extractedUrls : [];
  const draftLinkCount = countWebLinks(sourceLinks.map(({ url }) => url));
  const receiptLinkCount = countWebLinks(receiptLinks);
  const flags: string[] = [];
  const unusableLinks = [...sourceLinks.map(({ url }) => url), ...receiptLinks].filter((url) => !normalizeAttachedWebLink(url)).length;
  let receiptLabel: string;
  let recordedClaims = 0;

  if (parsed.kind === 'empty') {
    receiptLabel = 'Ingen faktakvittering vedlagt';
    flags.push('Det er ikke vedlagt et grunnlagsnotat for utkastet.');
  } else if (parsed.kind === 'plain') {
    receiptLabel = 'Ustrukturert grunnlagsnotat';
    flags.push('Notatet har ingen lesbar, strukturert oversikt over tall, datoer og aktører.');
  } else {
    const claims = [...parsed.verifiedNumbers, ...parsed.verifiedDates];
    recordedClaims = claims.length;
    const hasReadableFields = Boolean(parsed.summary) || parsed.sources.length > 0 ||
      claims.length > 0 || parsed.attributionChecks.length > 0 ||
      parsed.counterpart !== null || parsed.warnings.length > 0;
    receiptLabel = hasReadableFields ? 'Strukturert grunnlagsnotat' : 'Ingen lesbare kontrollopplysninger';
    if (!hasReadableFields) flags.push('Notatet inneholder ingen gjenkjennelige kontrollopplysninger.');
    for (const warning of parsed.warnings) flags.push(`Merknad i notatet: ${warning}`);
    if (parsed.counterpart?.status === 'missing') {
      flags.push(`Motpart mangler ifølge notatet${parsed.counterpart.note ? `: ${parsed.counterpart.note}` : '.'}`);
    } else if (parsed.counterpart?.status === 'unchecked') {
      flags.push(`Motpart er ikke avklart i notatet${parsed.counterpart.note ? `: ${parsed.counterpart.note}` : '.'}`);
    }
    for (const actor of parsed.attributionChecks.filter((row) => !row.ok)) {
      flags.push(`Aktør må sjekkes: ${actor.actor}${actor.note ? ` — ${actor.note}` : ''}`);
    }
    const claimsWithoutSource = claims.filter((row) => !row.source?.trim()).length;
    if (claimsWithoutSource > 0) {
      flags.push(claimsWithoutSource === 1
        ? '1 registrert tall eller dato mangler kildehenvisning i notatet.'
        : `${claimsWithoutSource} registrerte tall eller datoer mangler kildehenvisning i notatet.`);
    }
  }
  if (unusableLinks) flags.push(unusableLinks === 1
    ? '1 vedlagt lenke vises ikke som nettlenke fordi den er ugyldig eller inneholder innloggingsopplysninger.'
    : `${unusableLinks} vedlagte lenker vises ikke som nettlenker fordi de er ugyldige eller inneholder innloggingsopplysninger.`);
  if (draftLinkCount === 0 && receiptLinkCount === 0) {
    flags.unshift('Ingen gyldige nettlenker er registrert i utkastet eller notatet.');
  }
  return { receiptLabel, draftLinkCount, receiptLinkCount, recordedClaims, flags };
}
