const URL_IN_TEXT =
  /\bhttps?:\/\/[^\s<>"')\]]+/gi;

export type FactReceiptSourceRow = {
  label: string;
  url: string;
  note?: string;
};

export type FactReceiptVerifiedRow = {
  label: string;
  value: string;
  source?: string;
};

export type FactReceiptAttributionRow = {
  actor: string;
  ok: boolean;
  note?: string;
};

export type FactReceiptCounterpart = {
  status: 'present' | 'missing' | 'unchecked';
  label?: string;
  note?: string;
};

export type ParsedEditorialFactReceipt =
  | {
      kind: 'structured';
      summary: string | null;
      sources: FactReceiptSourceRow[];
      verifiedNumbers: FactReceiptVerifiedRow[];
      verifiedDates: FactReceiptVerifiedRow[];
      attributionChecks: FactReceiptAttributionRow[];
      counterpart: FactReceiptCounterpart | null;
      warnings: string[];
    }
  | {
      kind: 'plain';
      text: string;
      extractedUrls: string[];
    }
  | { kind: 'empty' };

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function parseSourceRow(value: unknown): FactReceiptSourceRow | null {
  if (typeof value === 'string' && value.trim()) {
    const url = value.trim();
    if (!/^https?:\/\//i.test(url)) return null;
    return { label: url, url };
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const url = asString(record.url) ?? asString(record.href);
  if (!url || !/^https?:\/\//i.test(url)) return null;
  const label = asString(record.label) ?? asString(record.title) ?? url;
  const note = asString(record.note) ?? asString(record.beskrivelse) ?? undefined;
  return { label, url, ...(note ? { note } : {}) };
}

function parseVerifiedRows(
  value: unknown,
  fallbackLabel: string,
): FactReceiptVerifiedRow[] {
  if (!Array.isArray(value)) return [];
  const rows: FactReceiptVerifiedRow[] = [];
  for (const entry of value) {
    if (typeof entry === 'string' && entry.trim()) {
      rows.push({ label: fallbackLabel, value: entry.trim() });
      continue;
    }
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const record = entry as Record<string, unknown>;
    const label =
      asString(record.label) ??
      asString(record.claim) ??
      asString(record.beskrivelse) ??
      fallbackLabel;
    const val =
      asString(record.value) ??
      asString(record.tall) ??
      asString(record.dato) ??
      asString(record.text);
    if (!val) continue;
    const source = asString(record.source) ?? asString(record.kilde) ?? undefined;
    rows.push({ label, value: val, ...(source ? { source } : {}) });
  }
  return rows;
}

function parseAttributionRows(value: unknown): FactReceiptAttributionRow[] {
  if (!Array.isArray(value)) return [];
  const rows: FactReceiptAttributionRow[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const record = entry as Record<string, unknown>;
    const actor =
      asString(record.actor) ??
      asString(record.parti) ??
      asString(record.party) ??
      asString(record.navn);
    if (!actor) continue;
    const ok =
      record.ok === true ||
      record.passed === true ||
      record.sjekket === true ||
      record.status === 'ok';
    const note = asString(record.note) ?? asString(record.merknad) ?? undefined;
    rows.push({ actor, ok, ...(note ? { note } : {}) });
  }
  return rows;
}

function parseCounterpart(record: Record<string, unknown>): FactReceiptCounterpart | null {
  const motpart = record.motpart ?? record.counterpart ?? record.motpart_sjekk;
  if (!motpart) return null;
  if (typeof motpart === 'string') {
    const normalized = motpart.trim().toLowerCase();
    if (normalized === 'mangler' || normalized === 'missing') {
      return { status: 'missing', note: motpart };
    }
    if (normalized === 'ok' || normalized === 'present') {
      return { status: 'present' };
    }
    return { status: 'unchecked', note: motpart };
  }
  if (!motpart || typeof motpart !== 'object' || Array.isArray(motpart)) return null;
  const mot = motpart as Record<string, unknown>;
  const statusRaw =
    asString(mot.status) ?? asString(mot.state) ?? asString(mot.tilstand) ?? '';
  const present =
    mot.present === true ||
    statusRaw === 'present' ||
    statusRaw === 'ok' ||
    statusRaw === 'funnet';
  const missing =
    mot.present === false ||
    statusRaw === 'missing' ||
    statusRaw === 'mangler' ||
    statusRaw === 'ikke_funnet';
  let status: FactReceiptCounterpart['status'] = 'unchecked';
  if (present) status = 'present';
  else if (missing) status = 'missing';
  const label = asString(mot.label) ?? asString(mot.navn) ?? undefined;
  const note = asString(mot.note) ?? asString(mot.merknad) ?? undefined;
  return { status, ...(label ? { label } : {}), ...(note ? { note } : {}) };
}

function tryParseStructuredJson(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('{')) return null;
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function extractUrlsFromPlainFactReceipt(text: string): string[] {
  const matches = text.match(URL_IN_TEXT) ?? [];
  const seen = new Set<string>();
  const urls: string[] = [];
  for (const match of matches) {
    const cleaned = match.replace(/[.,;]+$/, '');
    if (seen.has(cleaned)) continue;
    seen.add(cleaned);
    urls.push(cleaned);
  }
  return urls;
}

export function parseEditorialFactReceipt(
  raw: string | null | undefined,
): ParsedEditorialFactReceipt {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) return { kind: 'empty' };

  const structuredRoot = tryParseStructuredJson(trimmed);
  if (structuredRoot) {
    const textField = structuredRoot.text;
    let inner: Record<string, unknown> = structuredRoot;
    if (typeof textField === 'string') {
      const nested = tryParseStructuredJson(textField);
      inner = nested ?? structuredRoot;
    } else if (textField && typeof textField === 'object' && !Array.isArray(textField)) {
      inner = textField as Record<string, unknown>;
    }

    const deterministic =
      inner.deterministic && typeof inner.deterministic === 'object' && !Array.isArray(inner.deterministic)
        ? (inner.deterministic as Record<string, unknown>)
        : null;

    const summary =
      asString(inner.summary) ??
      asString(inner.sammendrag) ??
      asString(structuredRoot.summary) ??
      (deterministic ? asString(deterministic.title) : null) ??
      null;

    const sourceCandidates =
      inner.sources ?? inner.kilder ?? inner.primary_sources ?? inner.primærkilder;
    const sources = Array.isArray(sourceCandidates)
      ? sourceCandidates
          .map(parseSourceRow)
          .filter((row): row is FactReceiptSourceRow => row !== null)
      : [];

    const verifiedNumbers = parseVerifiedRows(
      inner.verified_numbers ??
        inner.verifiedNumbers ??
        inner.sjekkede_tall ??
        inner.tall,
      'Tall',
    );
    const verifiedDates = parseVerifiedRows(
      inner.verified_dates ??
        inner.verifiedDates ??
        inner.sjekkede_datoer ??
        inner.datoer,
      'Dato',
    );

    const attributionChecks = [
      ...parseAttributionRows(inner.attribution_checks),
      ...parseAttributionRows(inner.party_checks),
      ...parseAttributionRows(inner.parti_sjekk),
      ...parseAttributionRows(inner.aktør_sjekk),
    ];

    const counterpart = parseCounterpart(inner);

    const warnings: string[] = [];
    const warnList = inner.warnings ?? inner.advarsler;
    if (Array.isArray(warnList)) {
      for (const entry of warnList) {
        const line = asString(entry);
        if (line) warnings.push(line);
      }
    }

    return {
      kind: 'structured',
      summary,
      sources,
      verifiedNumbers,
      verifiedDates,
      attributionChecks,
      counterpart,
      warnings,
    };
  }

  return {
    kind: 'plain',
    text: trimmed,
    extractedUrls: extractUrlsFromPlainFactReceipt(trimmed),
  };
}

export function factReceiptReadinessFromParsed(
  parsed: ParsedEditorialFactReceipt,
  sourceCount: number,
): 'klar' | 'delvis' | 'mangler' {
  if (parsed.kind === 'empty') {
    return sourceCount > 0 ? 'delvis' : 'mangler';
  }
  if (parsed.kind === 'plain') {
    if (parsed.text.length > 40 || parsed.extractedUrls.length > 0) return 'delvis';
    return sourceCount > 0 ? 'delvis' : 'mangler';
  }
  const hasBody =
    Boolean(parsed.summary) ||
    parsed.sources.length > 0 ||
    parsed.verifiedNumbers.length > 0 ||
    parsed.verifiedDates.length > 0 ||
    parsed.attributionChecks.length > 0;
  if (!hasBody) {
    return sourceCount > 0 ? 'delvis' : 'mangler';
  }
  return parsed.sources.length > 0 || parsed.verifiedNumbers.length > 0 ? 'klar' : 'delvis';
}

export function editorialFactReceiptReadinessFromInternal(
  internalFactReceipt: Record<string, unknown>,
  sourceCount: number,
): 'klar' | 'delvis' | 'mangler' {
  const parsed = parseEditorialFactReceipt(
    Object.keys(internalFactReceipt).length > 0 ? JSON.stringify(internalFactReceipt) : null,
  );
  return factReceiptReadinessFromParsed(parsed, sourceCount);
}