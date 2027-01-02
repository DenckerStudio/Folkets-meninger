import { containsRelativeTimeWords } from '@/lib/admin/ord-vs-handling/text-guard';
import {
  extractIkraftDateBoundToPhrase,
  extractVerbatimLeadSentence,
  isFragmentLeadSentence,
  splitSentences,
} from '@/lib/admin/hurtigspor/date-extract';
import { formatBlogSentence, sourceContainsPhrase } from '@/lib/admin/hurtigspor/date-normalize';
import type { HurtigsporEventKind } from '@/lib/admin/hurtigspor/types';

const MAX_SENTENCES = 4;
const MIN_SENTENCES = 2;

type FactSlot = 'decision' | 'actor' | 'effective' | 'concrete';

function sentenceSlots(sentence: string, eventKind: HurtigsporEventKind): Set<FactSlot> {
  const slots = new Set<FactSlot>();
  const s = sentence.toLowerCase();
  if (
    /\b(lovfestes|vedtatt|trer i kraft|settes i kraft|ikraftsetter|sanksjon)\b/i.test(sentence)
  ) {
    slots.add('decision');
  }
  if (
    /\b(stortinget|regjeringen|departementet|justis- og beredskapsdepartementet|nærings- og fiskeridepartementet|kongelig resolusjon)\b/i.test(
      sentence,
    )
  ) {
    slots.add('actor');
  }
  if (/\b\d{1,2}\.\s*(?:januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember)\s+20\d{2}\b/i.test(sentence)) {
    slots.add('effective');
  }
  if (eventKind === 'lov_ikrafttredelse' && extractIkraftDateBoundToPhrase(sentence).ok) {
    slots.add('effective');
  }
  if (
    /\b(skal|innebærer|gjelder|omfatter|politiet skal|ordningen|reglene|loven)\b/i.test(s) &&
    sentence.length >= 40
  ) {
    slots.add('concrete');
  }
  return slots;
}

function skipSentence(sentence: string): boolean {
  const t = sentence.trim();
  if (t.length < 20) return true;
  if (t.length < 100 && !/[.!?]$/.test(t)) return true;
  if (containsRelativeTimeWords(t)) return true;
  if (/^[–—-]\s/.test(t)) return true;
  if (isFragmentLeadSentence(t)) return true;
  const quoteChars = (t.match(/[«»"]/g) ?? []).length;
  if (quoteChars >= 4 && quoteChars / t.length > 0.08) return true;
  return false;
}

function pickIkraftLead(bodyText: string, eventKind: HurtigsporEventKind): string | null {
  if (eventKind !== 'lov_ikrafttredelse') return null;
  return extractVerbatimLeadSentence(bodyText, eventKind);
}

export type BlogFactSentencesResult =
  | { ok: true; sentences: string[] }
  | { ok: false; reason: string };

/**
 * Velger 2–4 setninger som finnes ordrett i kildeteksten, dekker flere fakta,
 * og formateres med normaliserte datoer og setningsstart.
 */
function sentencesFromBodyText(bodyText: string): string[] {
  const paragraphs = bodyText
    .split(/\n\s*\n/)
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const out: string[] = [];
  for (const paragraph of paragraphs) {
    if (!/[.!?]/.test(paragraph) && paragraph.length < 100) {
      continue;
    }
    out.push(...splitSentences(paragraph));
  }
  return out;
}

export function buildBlogFactSentences(params: {
  bodyText: string;
  eventKind: HurtigsporEventKind;
}): BlogFactSentencesResult {
  const { bodyText, eventKind } = params;
  const candidates = sentencesFromBodyText(bodyText).filter((s) => !skipSentence(s));

  const selectedRaw: string[] = [];
  const coveredSlots = new Set<FactSlot>();

  const ikraftLead = pickIkraftLead(bodyText, eventKind);
  if (eventKind === 'lov_ikrafttredelse') {
    const bound = extractIkraftDateBoundToPhrase(bodyText);
    if (!bound.ok) {
      return { ok: false, reason: bound.reason };
    }
    if (ikraftLead && sourceContainsPhrase(bodyText, ikraftLead)) {
      selectedRaw.push(ikraftLead);
      for (const slot of sentenceSlots(ikraftLead, eventKind)) coveredSlots.add(slot);
    }
  } else if (eventKind === 'lov_vedtatt' || eventKind === 'ferdig_votering') {
    const lead =
      extractVerbatimLeadSentence(bodyText, eventKind) ??
      candidates.find((s) => /\bvedtatt\b/i.test(s));
    if (lead && sourceContainsPhrase(bodyText, lead)) {
      selectedRaw.push(lead);
      for (const slot of sentenceSlots(lead, eventKind)) coveredSlots.add(slot);
    }
  }

  const ranked = candidates
    .filter((s) => !selectedRaw.some((picked) => normalizePick(picked) === normalizePick(s)))
    .map((sentence) => {
      const slots = sentenceSlots(sentence, eventKind);
      let score = slots.size;
      for (const slot of slots) {
        if (!coveredSlots.has(slot)) score += 3;
      }
      if (/\bdepartementet\b/i.test(sentence)) score += 2;
      if (/\bstortinget har vedtatt\b/i.test(sentence)) score += 2;
      return { sentence, score, slots };
    })
    .sort((a, b) => b.score - a.score || b.sentence.length - a.sentence.length);

  for (const row of ranked) {
    if (selectedRaw.length >= MAX_SENTENCES) break;
    if (!sourceContainsPhrase(bodyText, row.sentence)) continue;
    selectedRaw.push(row.sentence);
    for (const slot of row.slots) coveredSlots.add(slot);
  }

  if (selectedRaw.length < MIN_SENTENCES) {
    return {
      ok: false,
      reason: 'For få ordrette fakta-setninger i kilden til bloggtekst (minst 2).',
    };
  }

  const sentences = selectedRaw.map((raw) => formatBlogSentence(raw));
  for (const sentence of sentences) {
    if (containsRelativeTimeWords(sentence)) {
      return { ok: false, reason: 'Valgt setning inneholder relative tidsuttrykk.' };
    }
    if (!sourceContainsPhrase(bodyText, sentence)) {
      return {
        ok: false,
        reason: 'En valgt setning kunne ikke verifiseres mot kilden etter formatering.',
      };
    }
  }

  return { ok: true, sentences };
}

function normalizePick(s: string): string {
  return s.trim().replace(/\s+/g, ' ');
}