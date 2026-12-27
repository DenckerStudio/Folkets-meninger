import type {
  FormbricksChoice,
  FormbricksLocalizedString,
  FormbricksQuestionSummary,
  FormbricksQuestionType,
} from '@/lib/admin/formbricks/types';
import { htmlToPlainText } from '@/lib/html-document';

function readLocalized(value: unknown): string {
  if (!value || typeof value !== 'object') return '';
  const def = (value as FormbricksLocalizedString).default;
  if (typeof def !== 'string') return '';
  const plain = htmlToPlainText(def).trim();
  return plain || def.trim();
}

function parseChoice(row: unknown): FormbricksChoice | null {
  if (!row || typeof row !== 'object') return null;
  const record = row as Record<string, unknown>;
  const id = typeof record.id === 'string' ? record.id : '';
  const label = readLocalized(record.label);
  if (!id) return null;
  return { id, label: label || id };
}

export function parseFormbricksQuestions(raw: unknown): FormbricksQuestionSummary[] {
  if (!Array.isArray(raw)) return [];
  const result: FormbricksQuestionSummary[] = [];
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const record = row as Record<string, unknown>;
    const id = typeof record.id === 'string' ? record.id : '';
    const type = (typeof record.type === 'string' ? record.type : 'unknown') as FormbricksQuestionType;
    if (!id) continue;
    const choicesRaw = record.choices;
    const choices = Array.isArray(choicesRaw)
      ? choicesRaw
          .map(parseChoice)
          .filter((choice): choice is FormbricksChoice => choice !== null)
      : [];
    result.push({
      id,
      type,
      headline: readLocalized(record.headline) || 'Spørsmål',
      required: record.required === true,
      choices,
    });
  }
  return result;
}

export function parseFormbricksSurveyName(raw: unknown): string {
  if (!raw || typeof raw !== 'object') return 'Uten navn';
  const name = (raw as { name?: unknown }).name;
  return typeof name === 'string' && name.trim() ? name.trim() : 'Uten navn';
}

export function parseFormbricksSurveyStatus(raw: unknown): string {
  if (!raw || typeof raw !== 'object') return 'unknown';
  const status = (raw as { status?: unknown }).status;
  return typeof status === 'string' ? status : 'unknown';
}