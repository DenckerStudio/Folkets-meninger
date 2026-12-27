import { containsRelativeTimeWords, isExactIsoDate } from '@/lib/admin/ord-vs-handling/text-guard';
import {
  extractKnownPoliticianSurnamesFromPostText,
  extractNumericTokensFromPostText,
  extractPersonNamesFromPostText,
  numericTokenSupportedByCorpus,
  surnameSupportedByCorpus,
} from '@/lib/admin/publishing-studio/some-motor/fact-check-extract';

const ISO_DATE_IN_TEXT =
  /\b(19|20)\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/g;

const DOCUMENT_ID_RE = /\b(?:Innst\.|Prop\.|Dok\.|Dokument|Melding)\s+[\dA-Za-z./\-–]+/gi;

const INTERNAL_STORTINGET_CASE_RE = /\b(?:Stortingssak|stortingssaken|Sak)\s+\d{4,}\b/i;
const AWKWARD_STORTINGET_PHRASE_RE = /Stortingets\s+stortingssak/i;

export type EditorialGuardResult =
  | { ok: true }
  | { ok: false; reasons: string[] };

function normalizeForContains(haystack: string, needle: string): boolean {
  return haystack.toLowerCase().includes(needle.trim().toLowerCase());
}

export function runSomeMotorEditorialGuard(input: {
  postText: string;
  sourceCorpus: string;
  personNames?: string[];
  exactDates?: string[];
  documentIds?: string[];
  politicianSurnameSet?: ReadonlySet<string>;
}): EditorialGuardResult {
  const reasons: string[] = [];
  const corpus = input.sourceCorpus.trim();
  const text = input.postText.trim();
  if (!text) {
    return { ok: false, reasons: ['Tom tekst'] };
  }

  if (containsRelativeTimeWords(text)) {
    reasons.push('Teksten bruker relative tidsuttrykk — bruk eksakte datoer fra kildene.');
  }

  if (INTERNAL_STORTINGET_CASE_RE.test(text)) {
    reasons.push('Teksten inneholder internt saksnummer — ikke inkluder i innlegget.');
  }

  if (AWKWARD_STORTINGET_PHRASE_RE.test(text)) {
    reasons.push('Teksten inneholder uhensiktsmessig formulering om stortingssak.');
  }

  for (const match of text.matchAll(ISO_DATE_IN_TEXT)) {
    const date = match[0];
    if (!corpus.includes(date)) {
      reasons.push(`Datoen ${date} finnes ikke i kildeteksten.`);
    }
    if (!isExactIsoDate(date)) {
      reasons.push(`Datoen ${date} er ikke et gyldig ISO-datoformat.`);
    }
  }

  const personNames = [
    ...new Set([
      ...(input.personNames ?? []),
      ...extractPersonNamesFromPostText(text),
    ]),
  ];
  for (const name of personNames) {
    const trimmed = name.trim();
    if (trimmed.length < 3) continue;
    if (!normalizeForContains(corpus, trimmed) && normalizeForContains(text, trimmed)) {
      reasons.push(`Personnavnet «${trimmed}» finnes ikke i kildeteksten.`);
    }
  }

  const surnameSet = input.politicianSurnameSet;
  for (const surname of extractKnownPoliticianSurnamesFromPostText(text, surnameSet)) {
    if (!surnameSupportedByCorpus(surname, corpus)) {
      reasons.push(`Politikernavnet «${surname}» finnes ikke i kildeteksten.`);
    }
  }

  for (const docId of input.documentIds ?? []) {
    const trimmed = docId.trim();
    if (!trimmed) continue;
    if (!normalizeForContains(corpus, trimmed) && normalizeForContains(text, trimmed)) {
      reasons.push(`Dokumentreferansen «${trimmed}» finnes ikke i kildeteksten.`);
    }
  }

  for (const match of text.matchAll(DOCUMENT_ID_RE)) {
    const id = match[0];
    if (!normalizeForContains(corpus, id)) {
      reasons.push(`Dokumentreferansen «${id}» finnes ikke i kildeteksten.`);
    }
  }

  for (const token of extractNumericTokensFromPostText(text)) {
    if (!numericTokenSupportedByCorpus(token, corpus)) {
      reasons.push(`Tallet ${token} finnes ikke i kildeteksten.`);
    }
  }

  if (/reddit/i.test(text)) {
    reasons.push('Teksten nevner Reddit — det er ikke tillatt i SoMe-utkast.');
  }

  if (/@[A-Za-z0-9_]{2,}/.test(text)) {
    reasons.push('Teksten ser ut til å inneholde brukernavn — ikke tillatt.');
  }

  if (reasons.length > 0) {
    return { ok: false, reasons };
  }
  return { ok: true };
}