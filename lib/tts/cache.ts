import { createHash } from 'node:crypto';
import { getServiceSupabase } from '@/lib/supabase';
import { PIPER_VOICE_NO_NB } from '@/lib/tts/config';
import type { TtsContentKind } from '@/lib/tts/types';

export function ttsContentHash(plainText: string, voice = PIPER_VOICE_NO_NB): string {
  return createHash('sha256').update(`${voice}\n${plainText}`, 'utf8').digest('hex');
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
  const audio = data.audio as unknown;
  if (audio instanceof Uint8Array) return audio;
  if (typeof audio === 'string') {
    return Uint8Array.from(Buffer.from(audio, 'base64'));
  }
  return null;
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
      audio: Buffer.from(args.audio),
    },
    { onConflict: 'content_hash' },
  );
}