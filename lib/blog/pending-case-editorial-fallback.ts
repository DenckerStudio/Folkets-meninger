/** Pure, read-only decisions. Not a generation or publication gate. */
const DAY = 86_400_000;
const ID = /^\d{1,12}$/;
const COUNTS = ['recentPublished', 'olderPublished', 'pending', 'expired', 'rejected', 'unknown'];
type Obj = Record<string, unknown>;
const object = (v: unknown): Obj | null =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Obj : null;
const zeroCoverage = (v: unknown) => {
  const o = object(v);
  return Boolean(o && COUNTS.every(k => o[k] === 0));
};
const strictCount = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const date = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) ? Date.parse(v) : NaN;
const fresh = (v: unknown, now: number, window: number) => {
  const ms = date(v);
  return Number.isFinite(ms) && ms <= now && now - ms <= window;
};
const oslo = (now: number) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Oslo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
const eventKey = (id: string) => 'sak-forklart:' + id;
const onlyReview = { reviewOnly: true, autoGenerate: false } as const;
const hold = (reason: string) => ({ status: 'hold' as const, reason, ...onlyReview });

function gateCheck(gate: unknown, caps: unknown, now: number) {
  const g = object(gate), c = object(caps);
  if (!g || !c || g.force_event_key !== '' || g.oslo_date !== oslo(now) || !fresh(g.readAt, now, 60_000) ||
      !strictCount(g.drafted_today) || !strictCount(g.attempts_today) || g.drafted_today > g.attempts_today ||
      !strictCount(c.maxDraftsPerDay) || !strictCount(c.maxAttemptsPerDay) ||
      c.maxDraftsPerDay < 1 || c.maxAttemptsPerDay < 1 ||
      !Array.isArray(g.blocked_keys) || !g.blocked_keys.every(k => typeof k === 'string' && k.trim().length > 0) ||
      !Array.isArray(g.recent_sak_ids) || !g.recent_sak_ids.every(k => typeof k === 'string' && ID.test(k))) return null;
  if (g.drafted_today >= c.maxDraftsPerDay || g.attempts_today >= c.maxAttemptsPerDay) return null;
  return { blocked: new Set<string>(g.blocked_keys), recent: new Set<string>(g.recent_sak_ids) };
}

function locked(gate: NonNullable<ReturnType<typeof gateCheck>>, id: string) {
  return gate.recent.has(id) || gate.blocked.has(eventKey(id)) || gate.blocked.has('sak:' + id);
}

function officialCaseUrl(raw: unknown, id: string) {
  if (typeof raw !== 'string') return false;
  try {
    const u = new URL(raw);
    return u.origin === 'https://www.stortinget.no' && !u.username && !u.password &&
      u.pathname.toLowerCase() === '/no/saker-og-publikasjoner/saker/sak/' &&
      u.searchParams.getAll('p').length === 1 && u.searchParams.get('p') === id;
  } catch { return false; }
}
function officialPrimaryUrl(raw: unknown) {
  if (typeof raw !== 'string') return false;
  try {
    const u = new URL(raw);
    if (u.username || u.password) return false;
    return (u.origin === 'https://data.stortinget.no' && u.pathname === '/eksport/publikasjon' && Boolean(u.searchParams.get('publikasjonid'))) ||
      (['https://www.stortinget.no', 'https://stortinget.no'].includes(u.origin) && /^\/no\/saker-og-publikasjoner\/publikasjoner\/[^/]+\/[^/]+\/[^/]+\/?$/i.test(u.pathname)) ||
      (['https://www.regjeringen.no','https://regjeringen.no'].includes(u.origin) && /^\/(?:id\/prp[0-9a-z]+|no\/dokumenter\/[^/]+\/id\d+)\/?$/i.test(u.pathname));
  } catch { return false; }
}

export function selectPendingEditorialFallback(input: { buildResult: unknown; gate: unknown; caps: unknown; opportunities: unknown }, now: number) {
  if (!Number.isFinite(now)) return hold('invalid_time');
  const build = object(input.buildResult);
  if (!build || build.no_candidates !== true || build.reason !== 'none_eligible') return hold('existing_branch_not_empty_or_incomplete');
  const g = gateCheck(input.gate, input.caps, now);
  if (!g) return hold('history_or_cap_gate_unavailable');
  const snapshot = object(input.opportunities);
  const availability = object(snapshot?.availability);
  if (!snapshot || snapshot.ok !== true || snapshot.mode !== 'editorial_discovery_only' || snapshot.autoGenerate !== false ||
      !availability || availability.cases !== true || availability.hearings !== true || availability.coverage !== true ||
      !Array.isArray(snapshot.candidates) || snapshot.candidates.length > 100) return hold('discovery_incomplete');
  const seen = new Set<string>();
  for (const raw of snapshot.candidates) {
    const row = object(raw);
    if (!row || !['case', 'hearing'].includes(String(row.kind)) || typeof row.id !== 'string' || !ID.test(row.id)) return hold('malformed_discovery');
    const identity = row.kind + ':' + row.id;
    if (seen.has(identity)) return hold('ambiguous_discovery');
    seen.add(identity);
  }
  for (const raw of snapshot.candidates) {
    const row = object(raw)!;
    const id = row.id as string;
    if (row.kind !== 'case' || row.sourceState !== 'pending' || row.sourceDateKind !== 'last_updated' ||
        row.nextAction !== 'investigate_source' || !zeroCoverage(row.linkedCoverage) ||
        !fresh(row.sourceDate, now, 30 * DAY) || !officialCaseUrl(row.officialUrl, id) || locked(g, id)) continue;
    return { status: 'verify_evidence' as const, caseId: id, candidateEventKey: eventKey(id), selectedAt: new Date(now).toISOString(), ...onlyReview };
  }
  return hold('no_unlocked_pending_source');
}

/** Require a fresh repeat of the existing gate, plus freshly verified primary and CMS evidence. */
type VerificationInput = { selected: unknown; gate: unknown; caps: unknown; evidence: unknown };
function verifyPendingEditorialEvidence(input: VerificationInput, now: number, compact: boolean) {
  if (!Number.isFinite(now)) return hold('invalid_time');
  const selected = object(input.selected), evidence = object(input.evidence), c = object(evidence?.case);
  const p = object(evidence?.primarySource);
  const id = selected?.caseId;
  if (selected?.status !== 'verify_evidence' || selected.reviewOnly !== true || selected.autoGenerate !== false ||
      typeof id !== 'string' || !ID.test(id) || selected.candidateEventKey !== eventKey(id) ||
      !fresh(selected.selectedAt, now, 5 * 60_000) || oslo(date(selected.selectedAt)) !== oslo(now)) return hold('selection_not_valid');
  const g = gateCheck(input.gate, input.caps, now);
  if (!g || locked(g, id)) return hold('history_or_cap_gate_unavailable');
  if (!evidence || evidence.ok !== true || evidence.mode !== 'editorial_discovery_only' || evidence.autoGenerate !== false ||
      evidence.nextAction !== 'editorial_fact_check' || evidence.candidateEventKey !== eventKey(id) ||
      evidence.thematicCoverage !== 'requires_editorial_review' || !zeroCoverage(evidence.lifecycle) ||
      !c || c.id !== id || c.sourceState !== 'pending' || !officialCaseUrl(c.officialUrl, id) ||
      !fresh(c.verifiedAt, now, 5 * 60_000) || date(c.verifiedAt) < date(selected.selectedAt) ||
      date(object(input.gate)?.readAt) < date(c.verifiedAt) || !fresh(c.registeredUpdateDate, now, 30 * DAY) ||
      typeof c.reference !== 'string' || !c.reference.trim() ||
      (compact ? evidence.evidenceFormat !== 'compact_verified_source_v1' || 'title' in c :
        evidence.evidenceFormat !== undefined || typeof c.title !== 'string' || !c.title.trim()) ||
      !p || p.reference !== c.reference || !['lovforslag','representantforslag'].includes(String(p.documentKind)) ||
      !officialPrimaryUrl(p.url) || !officialPrimaryUrl(p.fetchedUrl) ||
      (compact ? 'excerpt' in p || !strictCount(p.verifiedExcerptChars) || p.verifiedExcerptChars < 300 || p.verifiedExcerptChars > 8000 :
        typeof p.excerpt !== 'string' || p.excerpt.length < 300 || p.excerpt.length > 8000) ||
      typeof p.excerptTruncated !== 'boolean') return hold('primary_or_current_cms_evidence_unavailable');
  return { status: 'editorial_fact_check' as const, caseId: id, candidateEventKey: eventKey(id),
    thematicCoverage: 'requires_editorial_review' as const, ...onlyReview };
}

/** Full evidence route used when an editor explicitly views the source. */
export function verifyPendingEditorialFallback(input: VerificationInput, now: number) {
  return verifyPendingEditorialEvidence(input, now, false);
}

/** Compact protected route for n8n executions where excerpts must not be retained. */
export function verifyPendingEditorialSummary(input: VerificationInput, now: number) {
  return verifyPendingEditorialEvidence(input, now, true);
}
