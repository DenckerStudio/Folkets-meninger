import type { UpsertDebateSummaryBody } from '@/lib/research/debate-summaries/ops-schema';

export type DebateStandpointStance = 'for' | 'against' | 'nuanced';

export const DEBATE_STANCE_HEADINGS: Record<DebateStandpointStance, string> = {
  for: 'For forslaget',
  against: 'Mot forslaget',
  nuanced: 'Nyansert syn',
};

const LEGACY_LABEL_TO_STANCE: Record<string, DebateStandpointStance> = {
  'for forslaget': 'for',
  'mot forslaget': 'against',
  'nyansert syn': 'nuanced',
};

export type DebateStandpointResolution = DebateStandpointStance | 'split';

export type NormalizedDebateStandpoint = UpsertDebateSummaryBody['standpoints'][number] & {
  stance?: DebateStandpointStance;
};

function normalizeLabelKey(label: string): string {
  return label.trim().toLowerCase();
}

/** n8n «Relevans og tittel»: «<tittel> – argumenter for|mot» / «– nyanserte syn». */
const N8N_RELEVANS_LABEL_SUFFIX_RE =
  /\s*[-–—]\s*(argumenter\s+for|argumenter\s+mot|nyanserte?\s+syn)\s*$/iu;

function stanceFromRelevansLabelSuffix(suffix: string): DebateStandpointStance | null {
  const key = normalizeLabelKey(suffix);
  if (key === 'argumenter for') return 'for';
  if (key === 'argumenter mot') return 'against';
  if (key === 'nyansert syn' || key === 'nyanserte syn') return 'nuanced';
  return null;
}

export function resolveStandpointStanceFromLabel(label: string): DebateStandpointStance | null {
  const exact = LEGACY_LABEL_TO_STANCE[normalizeLabelKey(label)];
  if (exact) return exact;

  const trimmed = label.trim();
  const suffixMatch = N8N_RELEVANS_LABEL_SUFFIX_RE.exec(trimmed);
  if (suffixMatch?.[1]) {
    return stanceFromRelevansLabelSuffix(suffixMatch[1]);
  }
  return null;
}

export function resolveStandpointResolution(
  standpoint: NormalizedDebateStandpoint,
): DebateStandpointResolution {
  if (standpoint.stance) {
    return standpoint.stance;
  }
  const fromLabel = resolveStandpointStanceFromLabel(standpoint.label);
  if (fromLabel) {
    return fromLabel;
  }

  const hasFor = standpoint.arguments_for.length > 0;
  const hasAgainst = standpoint.arguments_against.length > 0;
  if (hasFor && hasAgainst) {
    return 'split';
  }
  if (hasAgainst) {
    return 'against';
  }
  if (hasFor) {
    return 'for';
  }
  return 'nuanced';
}

export function argumentsForStandpointResolution(
  standpoint: NormalizedDebateStandpoint,
  resolution: DebateStandpointStance,
): UpsertDebateSummaryBody['standpoints'][number]['arguments_for'] {
  if (resolution === 'against') {
    return standpoint.arguments_against;
  }
  return standpoint.arguments_for;
}

export const DEBATE_STANCE_RENDER_ORDER: DebateStandpointStance[] = ['for', 'against', 'nuanced'];