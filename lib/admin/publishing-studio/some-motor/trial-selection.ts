import { generateWithAnswerLlm, isAnswerLlmConfigured } from '@/lib/blog/answer-llm';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';

export type TrialCandidate = {
  caseKey: string;
  draftIds: string[];
  channels: string[];
  preview: string;
  relatedTitle: string | null;
};

export type TrialSelectionResult = {
  pickDate: string;
  selected: Array<{ caseKey: string; draftIds: string[]; reason: string }>;
  skippedReason: string | null;
  log: Record<string, unknown>;
};

function pickDateOslo(date = new Date()): string {
  return date.toLocaleDateString('sv-SE', { timeZone: 'Europe/Oslo' });
}

export function buildTrialCandidatesFromDrafts(
  drafts: SomeDraftRow[],
  passingCaseKeys: ReadonlySet<string>,
): TrialCandidate[] {
  const byCase = new Map<string, SomeDraftRow[]>();
  for (const d of drafts) {
    const gate = d.qualityGate as { ok?: boolean } | undefined;
    if (gate && gate.ok === false) continue;
    const key = d.caseKey?.trim();
    if (!key || !passingCaseKeys.has(key)) continue;
    const list = byCase.get(key) ?? [];
    list.push(d);
    byCase.set(key, list);
  }

  const out: TrialCandidate[] = [];
  for (const [caseKey, rows] of byCase) {
    const preview = rows[0]?.bodyText?.slice(0, 200) ?? '';
    out.push({
      caseKey,
      draftIds: rows.map((r) => r.id),
      channels: [...new Set(rows.map((r) => r.channel))],
      preview,
      relatedTitle: rows[0]?.relatedTitle ?? null,
    });
  }
  return out;
}

export async function selectTrialPicksWithLocalAi(args: {
  candidates: TrialCandidate[];
  maxPicks?: number;
  now?: Date;
}): Promise<TrialSelectionResult> {
  const pickDate = pickDateOslo(args.now ?? new Date());
  const maxPicks = args.maxPicks ?? 3;
  const log: Record<string, unknown> = { candidateCount: args.candidates.length };

  if (args.candidates.length === 0) {
    return {
      pickDate,
      selected: [],
      skippedReason: 'Ingen utkast besto kvalitetssperrene denne dagen.',
      log,
    };
  }

  if (!isAnswerLlmConfigured()) {
    const fallback = args.candidates.slice(0, maxPicks).map((c) => ({
      caseKey: c.caseKey,
      draftIds: c.draftIds,
      reason: 'Lokal AI ikke konfigurert — vist som manuell reserveliste (maks tre).',
    }));
    log.mode = 'fallback_no_llm';
    return { pickDate, selected: fallback, skippedReason: null, log };
  }

  const prompt = [
    'Du er redaksjonell assistent for Folkets Meninger (bokmål).',
    `Velg 1–${maxPicks} saker som er best egnet for offentlig SoMe i dag.`,
    'Kun saker fra listen — ikke finn på nye. Begrunn kort (maks 25 ord per sak).',
    'Svar som JSON-array: [{"caseKey":"...","reason":"..."}]',
    '',
    'Kandidater:',
    ...args.candidates.map(
      (c, i) =>
        `${i + 1}. caseKey=${c.caseKey} kanaler=${c.channels.join(',')} tittel=${c.relatedTitle ?? '—'} tekst=${c.preview}`,
    ),
  ].join('\n');

  try {
    const raw = await generateWithAnswerLlm(prompt, { timeoutMs: 45_000 });
    log.rawLength = raw.length;
    const match = raw.match(/\[[\s\S]*\]/);
    const parsed = match ? (JSON.parse(match[0]) as Array<{ caseKey?: string; reason?: string }>) : [];
    const selected: TrialSelectionResult['selected'] = [];
    for (const entry of parsed) {
      const key = entry.caseKey?.trim();
      if (!key) continue;
      const cand = args.candidates.find((c) => c.caseKey === key);
      if (!cand) continue;
      selected.push({
        caseKey: key,
        draftIds: cand.draftIds,
        reason: entry.reason?.trim() || 'Valgt av lokal AI.',
      });
      if (selected.length >= maxPicks) break;
    }
    if (selected.length === 0) {
      return {
        pickDate,
        selected: [],
        skippedReason: 'Lokal AI fant ingen passende saker (tomt eller ugyldig svar).',
        log: { ...log, mode: 'llm_empty' },
      };
    }
    return { pickDate, selected, skippedReason: null, log: { ...log, mode: 'llm' } };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'ukjent';
    log.llmError = message;
    return {
      pickDate,
      selected: [],
      skippedReason: `Lokal AI feilet: ${message}`,
      log,
    };
  }
}