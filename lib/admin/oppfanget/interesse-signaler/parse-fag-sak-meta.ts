export type FagSakAiGroupMeta = {
  outlets: string[];
  dateFrom: string | null;
  dateTo: string | null;
  topicCategory: string | null;
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function splitOutlets(part: string): string[] {
  return part
    .split(',')
    .map((segment) => segment.trim())
    .filter(Boolean);
}

function parseDateRange(part: string): { from: string | null; to: string | null } {
  const trimmed = part.trim();
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})\s*[–-]\s*(\d{4}-\d{2}-\d{2})$/);
  if (!match) return { from: null, to: null };
  const from = match[1] ?? '';
  const to = match[2] ?? '';
  if (!ISO_DATE.test(from) || !ISO_DATE.test(to)) return { from: null, to: null };
  return { from, to };
}

/**
 * `ai_group` for kind=fag_sak:
 * «utlatelser, kommaseparert» | «YYYY-MM-DD–YYYY-MM-DD» | «temakategori»
 */
export function parseFagSakAiGroupMeta(aiGroup: string | null): FagSakAiGroupMeta {
  if (!aiGroup?.trim()) {
    return { outlets: [], dateFrom: null, dateTo: null, topicCategory: null };
  }
  const parts = aiGroup.split(' | ').map((part) => part.trim());
  if (parts.length < 3) {
    return {
      outlets: [],
      dateFrom: null,
      dateTo: null,
      topicCategory: aiGroup.trim(),
    };
  }
  const { from, to } = parseDateRange(parts[1] ?? '');
  return {
    outlets: splitOutlets(parts[0] ?? ''),
    dateFrom: from,
    dateTo: to,
    topicCategory: parts[2]?.trim() || null,
  };
}