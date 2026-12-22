import {
  meiliDocumentId,
  type MeiliCrossSearchDocument,
} from '@/lib/meilisearch/types';

export type PartyPromiseMeiliRow = {
  id: string;
  party_code: string;
  party_name: string;
  period: string;
  program_title: string;
  source_url: string;
  chapter: string | null;
  topic_tags: string[];
  promise_text: string;
  summary: string | null;
  created_at: string;
};

export function mapPartyPromiseToMeiliDocument(row: PartyPromiseMeiliRow): MeiliCrossSearchDocument {
  const title =
    row.program_title?.trim() ||
    row.chapter?.trim() ||
    row.promise_text.trim().slice(0, 120) ||
    'Partiløfte';
  const excerpt = (row.summary?.trim() || row.promise_text.trim()).slice(0, 400);
  const createdMs = Date.parse(row.created_at);

  return {
    id: meiliDocumentId('party_promise', row.id),
    kind: 'party_promise',
    entity_type: 'party_promise',
    title,
    excerpt,
    href: row.source_url.trim(),
    sourceLabel: row.party_name.trim() || row.party_code.trim(),
    politicianId: null,
    politicianName: null,
    topic: row.chapter?.trim() || (row.topic_tags[0] ?? null),
    airDate: null,
    publishedAt: Number.isFinite(createdMs) ? createdMs : null,
    party_code: row.party_code.trim(),
    party_name: row.party_name.trim(),
    period: row.period.trim(),
    chapter: row.chapter?.trim() || null,
    topic_tags: row.topic_tags,
    source_url: row.source_url.trim(),
    promise_text: row.promise_text.trim(),
  };
}