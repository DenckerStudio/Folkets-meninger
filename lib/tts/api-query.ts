import type { TtsContentKind } from '@/lib/tts/types';

export type ParsedTtsContentQuery =
  | { ok: true; kind: TtsContentKind; id: string }
  | { ok: false };

export function parseTtsContentQuery(args: {
  kind: string | null;
  id: string | null;
  slug?: string | null;
}): ParsedTtsContentQuery {
  const kind = args.kind === 'blogg' || args.kind === 'sak' ? args.kind : null;
  const id = args.id?.trim() || args.slug?.trim() || '';
  if (!kind || !id) return { ok: false };
  return { ok: true, kind, id };
}