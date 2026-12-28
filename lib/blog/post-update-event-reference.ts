export const POST_UPDATE_EVENT_PROVIDERS = ['stortinget', 'external'] as const;
export type PostUpdateEventProvider = (typeof POST_UPDATE_EVENT_PROVIDERS)[number];

export const STORTINGET_EVENT_REF_KINDS = ['votering', 'horing', 'sak'] as const;
export type StortingetEventRefKind = (typeof STORTINGET_EVENT_REF_KINDS)[number];

export type PostUpdateEventReference =
  | {
      provider: 'stortinget';
      kind: StortingetEventRefKind;
      sak_id?: string | null;
      votering_id?: string | null;
      horing_id?: string | null;
    }
  | {
      provider: 'external';
      primary_source_url: string;
      subject_identifiers: string[];
    };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function parsePostUpdateEventReference(
  raw: unknown,
): { ok: true; value: PostUpdateEventReference } | { ok: false; error: string } {
  if (!isRecord(raw)) {
    return { ok: false, error: 'event_reference må være et objekt' };
  }

  const provider = typeof raw.provider === 'string' ? raw.provider.trim() : '';
  if (provider === 'stortinget') {
    const kind = typeof raw.kind === 'string' ? raw.kind.trim() : '';
    if (!STORTINGET_EVENT_REF_KINDS.includes(kind as StortingetEventRefKind)) {
      return { ok: false, error: 'event_reference.kind for stortinget er ugyldig' };
    }
    return {
      ok: true,
      value: {
        provider: 'stortinget',
        kind: kind as StortingetEventRefKind,
        sak_id:
          typeof raw.sak_id === 'string'
            ? raw.sak_id.trim()
            : typeof raw.sakId === 'string'
              ? raw.sakId.trim()
              : null,
        votering_id:
          typeof raw.votering_id === 'string'
            ? raw.votering_id.trim()
            : typeof raw.voteringId === 'string'
              ? raw.voteringId.trim()
              : null,
        horing_id:
          typeof raw.horing_id === 'string'
            ? raw.horing_id.trim()
            : typeof raw.horingId === 'string'
              ? raw.horingId.trim()
              : null,
      },
    };
  }

  if (provider === 'external') {
    const primary =
      typeof raw.primary_source_url === 'string'
        ? raw.primary_source_url.trim()
        : typeof raw.primarySourceUrl === 'string'
          ? raw.primarySourceUrl.trim()
          : '';
    const idsRaw = raw.subject_identifiers ?? raw.subjectIdentifiers;
    const subject_identifiers = Array.isArray(idsRaw)
      ? idsRaw
          .filter((entry): entry is string => typeof entry === 'string')
          .map((entry) => entry.trim())
          .filter(Boolean)
      : [];
    if (!primary) {
      return { ok: false, error: 'external event_reference krever primary_source_url' };
    }
    if (subject_identifiers.length === 0) {
      return { ok: false, error: 'external event_reference krever subject_identifiers' };
    }
    return {
      ok: true,
      value: {
        provider: 'external',
        primary_source_url: primary,
        subject_identifiers,
      },
    };
  }

  return { ok: false, error: 'event_reference.provider må være stortinget eller external' };
}