/**
 * Seriøsitetsscore (0–100) for interessesignaler og research-tema.
 *
 * Hvert signal scores ut fra tre normaliserte komponenter på skala 0–1:
 *
 * - **Poeng** — log-skalert volum: `ln(1 + max(score, 0)) / ln(1 + SERIOUSNESS_SCORE_SCALE)`,
 *   begrenset til \[0, 1\]. Ekstreme enkeltposter dominerer ikke.
 * - **Kommentarer per poeng** — diskusjonstetthet med tak:
 *   `min(max(contention, 0), SERIOUSNESS_CONTENTION_CAP) / SERIOUSNESS_CONTENTION_CAP`.
 * - **Relevans** (1–5) — `clamp((relevance - 1) / 4, 0, 1)`.
 *   Manglende relevans behandles som nøytral (`SERIOUSNESS_RELEVANCE_NEUTRAL_NORM`).
 *
 * Signalet:
 * `round(100 × (W_SCORE×poeng + W_CONTENTION×komp + W_RELEVANCE×relevans))`.
 *
 * Tema-score er aritmetisk gjennomsnitt av tilhørende signal-scorer (avrundet);
 * tom liste gir 0.
 */

export const SERIOUSNESS_WEIGHT_SCORE = 0.4;
export const SERIOUSNESS_WEIGHT_CONTENTION = 0.25;
export const SERIOUSNESS_WEIGHT_RELEVANCE = 0.35;

/** Referansepoeng der log-komponenten når 1. */
export const SERIOUSNESS_SCORE_SCALE = 10_000;

/** Maks antall kommentarer per poeng som teller fullt i komponenten. */
export const SERIOUSNESS_CONTENTION_CAP = 5;

/** Normalisert relevans (0–1) når `relevance` mangler. Tilsvarer 3/5. */
export const SERIOUSNESS_RELEVANCE_NEUTRAL_NORM = 0.5;

export type ResearchSeriousnessSignalInput = {
  score: number;
  /** Kommentarer per poeng (contention). */
  contention: number;
  /** AI-relevans 1–5, eller null. */
  relevance: number | null;
};

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function normalizeScoreComponent(score: number): number {
  const safe = Math.max(0, score);
  const denom = Math.log(1 + SERIOUSNESS_SCORE_SCALE);
  if (denom <= 0) return 0;
  return clamp01(Math.log(1 + safe) / denom);
}

function normalizeContentionComponent(contention: number): number {
  const safe = Math.max(0, contention);
  const capped = Math.min(safe, SERIOUSNESS_CONTENTION_CAP);
  return clamp01(capped / SERIOUSNESS_CONTENTION_CAP);
}

function normalizeRelevanceComponent(relevance: number | null): number {
  if (relevance === null || relevance === undefined) {
    return SERIOUSNESS_RELEVANCE_NEUTRAL_NORM;
  }
  if (!Number.isFinite(relevance)) {
    return SERIOUSNESS_RELEVANCE_NEUTRAL_NORM;
  }
  return clamp01((relevance - 1) / 4);
}

/** Én seriøsitetsscore (0–100) for ett interessesignal. */
export function computeResearchSignalSeriousnessScore(
  input: ResearchSeriousnessSignalInput,
): number {
  const scoreNorm = normalizeScoreComponent(input.score);
  const contentionNorm = normalizeContentionComponent(input.contention);
  const relevanceNorm = normalizeRelevanceComponent(input.relevance);

  const blended =
    SERIOUSNESS_WEIGHT_SCORE * scoreNorm +
    SERIOUSNESS_WEIGHT_CONTENTION * contentionNorm +
    SERIOUSNESS_WEIGHT_RELEVANCE * relevanceNorm;

  return Math.round(clamp01(blended) * 100);
}

/** Aggregerer signal-scorer til ett tema (gjennomsnitt, 0–100). */
export function aggregateResearchTopicSeriousnessScore(signalScores: number[]): number {
  const finite = signalScores.filter((s) => Number.isFinite(s));
  if (finite.length === 0) return 0;
  const sum = finite.reduce((acc, s) => acc + s, 0);
  return Math.round(sum / finite.length);
}

/** Hjelper: score fra rå felt (brukes i admin-lister). */
export function researchSeriousnessFromSignalFields(
  score: number,
  contention: number,
  relevance: number | null,
): number {
  return computeResearchSignalSeriousnessScore({ score, contention, relevance });
}