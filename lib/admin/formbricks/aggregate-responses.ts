import { normalizeAnswerValues } from '@/lib/admin/formbricks/parse-responses';
import type { FormbricksParsedResponse } from '@/lib/admin/formbricks/parse-responses';
import type {
  FormbricksQuestionAggregate,
  FormbricksQuestionSummary,
} from '@/lib/admin/formbricks/types';

const CHOICE_TYPES = new Set(['multipleChoiceSingle', 'multipleChoiceMulti', 'pictureSelection']);
const NUMERIC_TYPES = new Set(['rating', 'nps']);

function isOpenTextType(type: string): boolean {
  return type === 'openText';
}

export function aggregateFormbricksResponses(args: {
  questions: FormbricksQuestionSummary[];
  responses: FormbricksParsedResponse[];
}): { aggregates: FormbricksQuestionAggregate[]; freeTextAnswers: string[] } {
  const { questions, responses } = args;
  const freeTextAnswers: string[] = [];
  const aggregates: FormbricksQuestionAggregate[] = [];

  for (const question of questions) {
    if (isOpenTextType(question.type)) {
      const answers: string[] = [];
      let skipped = 0;
      for (const response of responses) {
        const raw = response.data[question.id];
        const values = normalizeAnswerValues(raw);
        if (values.length === 0) {
          skipped += 1;
          continue;
        }
        for (const value of values) {
          if (value.length >= 3) {
            answers.push(value);
            freeTextAnswers.push(value);
          }
        }
      }
      aggregates.push({
        questionId: question.id,
        type: 'openText',
        headline: question.headline,
        totalAnswers: answers.length,
        skipped,
        sampleAnswers: answers.slice(0, 8),
      });
      continue;
    }

    if (CHOICE_TYPES.has(question.type)) {
      const counts = new Map<string, number>();
      for (const choice of question.choices) {
        counts.set(choice.id, 0);
      }
      let skipped = 0;
      let totalAnswers = 0;
      for (const response of responses) {
        const raw = response.data[question.id];
        const values = normalizeAnswerValues(raw);
        if (values.length === 0) {
          skipped += 1;
          continue;
        }
        totalAnswers += 1;
        if (question.type === 'multipleChoiceMulti') {
          const selected = Array.isArray(raw) ? raw : values;
          for (const entry of selected) {
            const key = typeof entry === 'string' ? entry : String(entry);
            counts.set(key, (counts.get(key) ?? 0) + 1);
          }
        } else {
          const key = values[0] ?? '';
          if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
        }
      }
      const distribution = question.choices.map((choice) => {
        const count = counts.get(choice.id) ?? 0;
        const percentage = totalAnswers > 0 ? Math.round((count / totalAnswers) * 1000) / 10 : 0;
        return {
          choiceId: choice.id,
          label: choice.label,
          count,
          percentage,
        };
      });
      aggregates.push({
        questionId: question.id,
        type: 'choice',
        headline: question.headline,
        totalAnswers,
        skipped,
        distribution,
      });
      continue;
    }

    if (NUMERIC_TYPES.has(question.type)) {
      const numbers: number[] = [];
      let skipped = 0;
      for (const response of responses) {
        const raw = response.data[question.id];
        const values = normalizeAnswerValues(raw);
        if (values.length === 0) {
          skipped += 1;
          continue;
        }
        const n = Number(values[0]);
        if (Number.isFinite(n)) numbers.push(n);
      }
      const buckets =
        question.type === 'nps'
          ? buildNpsBuckets(numbers)
          : buildRatingBuckets(numbers);
      aggregates.push({
        questionId: question.id,
        type: 'numeric',
        headline: question.headline,
        totalAnswers: numbers.length,
        skipped,
        average:
          numbers.length > 0
            ? Math.round((numbers.reduce((a, b) => a + b, 0) / numbers.length) * 10) / 10
            : null,
        min: numbers.length > 0 ? Math.min(...numbers) : null,
        max: numbers.length > 0 ? Math.max(...numbers) : null,
        buckets,
      });
      continue;
    }

    aggregates.push({
      questionId: question.id,
      type: 'unsupported',
      headline: question.headline,
      totalAnswers: 0,
      skipped: responses.length,
      note: `Spørsmålstype «${question.type}» vises ikke i denne visningen ennå.`,
    });
  }

  return { aggregates, freeTextAnswers };
}

function buildRatingBuckets(numbers: number[]): Array<{ label: string; count: number }> {
  const buckets = new Map<string, number>();
  for (const n of numbers) {
    const label = String(Math.round(n));
    buckets.set(label, (buckets.get(label) ?? 0) + 1);
  }
  return [...buckets.entries()]
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([label, count]) => ({ label, count }));
}

function buildNpsBuckets(numbers: number[]): Array<{ label: string; count: number }> {
  const detractors = numbers.filter((n) => n >= 0 && n <= 6).length;
  const passives = numbers.filter((n) => n >= 7 && n <= 8).length;
  const promoters = numbers.filter((n) => n >= 9 && n <= 10).length;
  return [
    { label: 'Detraktorer (0–6)', count: detractors },
    { label: 'Passive (7–8)', count: passives },
    { label: 'Promotører (9–10)', count: promoters },
  ];
}