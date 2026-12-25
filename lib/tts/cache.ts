import { createHash } from 'node:crypto';
import { getServiceSupabase } from '@/lib/supabase';
import { decodeByteaFromPostgrest, encodeByteaForPostgrest } from '@/lib/tts/bytea';
import { getPiperLengthScale, PIPER_VOICE_NO_NB } from '@/lib/tts/config';
import { TTS_NB_NORMALIZE_VERSION } from '@/lib/tts/normalize-nb';
import type { TtsContentKind } from '@/lib/tts/types';

export function ttsContentHash(
  plainText: string,
  voice = PIPER_VOICE_NO_NB,
  lengthScale = getPiperLengthScale(),
  normalizeVersion = TTS_NB_NORMALIZE_VERSION,
): string {
  return createHash('sha256')
    .update(
      `${voice}\nlength_scale=${lengthScale}\nnormalize_nb=${normalizeVersion}\n${plainText}`,
      'utf8',
    )
    .digest('hex');
}

export async function readTtsAudioFromCache(contentHash: string): Promise<Uint8Array | null> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('tts_synthesis_cache')
    .select('audio')
    .eq('content_hash', contentHash)
    .maybeSingle();

  if (error || !data?.audio) return null;
  return decodeByteaFromPostgrest(data.audio);
}

export async function writeTtsAudioToCache(args: {
  contentHash: string;
  kind: TtsContentKind;
  contentId: string;
  audio: Uint8Array;
}): Promise<void> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  const service = getServiceSupabase();
  await service.from('tts_synthesis_cache').upsert(
    {
      content_hash: args.contentHash,
      content_type: args.kind,
      content_id: args.contentId,
      voice: PIPER_VOICE_NO_NB,
      audio: encodeByteaForPostgrest(args.audio),
    },
    { onConflict: 'content_hash' },
  );
}