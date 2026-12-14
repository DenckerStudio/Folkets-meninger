export type SakTitleDisplayInput = {
  /** Kort bokmålstittel fra stortinget_issues.short_title (n8n). */
  shortTitle?: string | null;
  /** Offisiell/full tittel fra Stortinget (detail.tittel / cache). */
  officialTitle: string;
};

export type SakTitleDisplay = {
  heading: string;
  officialTitle: string | null;
};

function normalizeTitle(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

/** Velg h1 og eventuell undertittel for sakssiden og metadata. */
export function resolveSakTitleDisplay(input: SakTitleDisplayInput): SakTitleDisplay {
  const official = normalizeTitle(input.officialTitle);
  const short = normalizeTitle(input.shortTitle ?? '');

  if (short && official && short.localeCompare(official, 'nb', { sensitivity: 'accent' }) !== 0) {
    return { heading: short, officialTitle: official };
  }

  const heading = official || short;
  return { heading, officialTitle: null };
}

/** Lang/offisiell Stortinget-tittel (ikke n8n short_title). */
export function resolveStortingetOfficialTitle(input: {
  tittel?: string | null;
  sakTitle?: string | null;
}): string {
  return normalizeTitle((input.tittel || input.sakTitle || '').trim());
}