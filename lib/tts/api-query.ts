import type { TtsContentKind } from '@/lib/tts/types';
import { parseCanoraVoice, type CanoraVoice } from '@/lib/tts/voice';

export type ParsedTtsContentQuery =
  | { ok: true; kind: TtsContentKind; id: string; voice: CanoraVoice }
  | { ok: false };

export function parseTtsContentQuery(args: {
  kind: string | null;
  id: string | null;
  slug?: string | null;
  voice?: string | null;
}): ParsedTtsContentQuery {
  const kind = args.kind === 'blogg' || args.kind === 'sak' ? args.kind : null;
  const id = args.id?.trim() || args.slug?.trim() || '';
  if (!kind || !id) return { ok: false };
  const voice = parseCanoraVoice(args.voice);
  return { ok: true, kind, id, voice };
}