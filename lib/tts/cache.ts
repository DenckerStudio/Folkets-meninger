import { createHash } from 'node:crypto';
import { getServiceSupabase } from '@/lib/supabase';
import { decodeByteaFromPostgrest, encodeByteaForPostgrest } from '@/lib/tts/bytea';
import { getPiperLengthScale, PIPER_VOICE_NO_NB } from '@/lib/tts/config';
import { TTS_NB_NORMALIZE_VERSION } from '@/lib/tts/normalize-nb';
import type { TtsContentKind } from '@/lib/tts/types';
import { canoraCacheVoiceKey, type CanoraVoice } from '@/lib/tts/voice';

/**
 * Hash-nøkkel for oppslag i `tts_synthesis_cache`.
 * Inkluderer alltid `normalize_nb` (uttale-regelversjon).
 * Canora: `canora:lars` / `canora:ingrid` (uten length_scale).
 * Piper: `no_NO-talesyntese-medium` + length_scale.
 */
export function ttsContentHash(
  plainText: string,
  cacheVoiceKey: string,
  lengthScale = getPiperLengthScale(),
  normalizeVersion = TTS_NB_NORMALIZE_VERSION,
): string {
  const normalizeLine = `normalize_nb=${normalizeVersion}\n`;
  const payload = cacheVoiceKey.startsWith('canora:')
    ? `${cacheVoiceKey}\n${normalizeLine}${plainText}`
    : `${cacheVoiceKey}\nlength_scale=${lengthScale}\n${normalizeLine}${plainText}`;
  return createHash('sha256').update(payload, 'utf8').digest('hex');
}

/** Primær cache-nøkkel for forespørsel med valgt Canora-stemme. */
export function ttsRequestCacheVoiceKey(canoraVoice: CanoraVoice, useCanora: boolean): string {
  return useCanora ? canoraCacheVoiceKey(canoraVoice) : PIPER_VOICE_NO_NB;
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
  cacheVoiceKey: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { ok: false, error: 'TTS-cache er ikke konfigurert.' };
  }
  const service = getServiceSupabase();
  const { error } = await service.from('tts_synthesis_cache').upsert(
    {
      content_hash: args.contentHash,
      content_type: args.kind,
      content_id: args.contentId,
      voice: args.cacheVoiceKey,
      audio: encodeByteaForPostgrest(args.audio),
    },
    { onConflict: 'content_hash' },
  );
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}