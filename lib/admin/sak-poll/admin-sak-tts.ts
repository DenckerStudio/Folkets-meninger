import 'server-only';

import { isTtsConfigured } from '@/lib/tts/config';
import { ttsContentHash, writeTtsAudioToCache } from '@/lib/tts/cache';
import { readCachedTtsAudio } from '@/lib/tts/read-cached-audio';
import { normalizeNbForTts } from '@/lib/tts/normalize-nb';
import { resolvePublishedTtsContent } from '@/lib/tts/resolve-published-content';
import { synthesizeTts } from '@/lib/tts/synthesize';
import { getServiceSupabase } from '@/lib/supabase';
import type { CanoraVoice } from '@/lib/tts/voice';

export type AdminSakTtsStatus =
  | { ok: true; configured: true; cached: boolean; voice: CanoraVoice }
  | { ok: true; configured: false; cached: false; voice?: undefined }
  | { ok: false; status: number; error: string };

export async function getAdminSakTtsStatus(
  issueId: string,
  voice: CanoraVoice,
): Promise<AdminSakTtsStatus> {
  if (!isTtsConfigured()) {
    return { ok: true, configured: false, cached: false };
  }

  const resolved = await resolvePublishedTtsContent({ kind: 'sak', id: issueId });
  if (!resolved.ok) {
    return { ok: false, status: resolved.status, error: resolved.error };
  }

  const speechText = normalizeNbForTts(resolved.plainText);
  const cached = await readCachedTtsAudio(speechText, voice);
  return { ok: true, configured: true, cached: Boolean(cached), voice };
}

export async function regenerateAdminSakTtsAudio(
  issueId: string,
  voice: CanoraVoice,
): Promise<
  | { ok: true; bytes: Uint8Array; cacheVoiceKey: string; contentHash: string }
  | { ok: false; status: number; error: string }
> {
  if (!isTtsConfigured()) {
    return { ok: false, status: 503, error: 'Opplesning er ikke tilgjengelig akkurat nå.' };
  }

  const resolved = await resolvePublishedTtsContent({ kind: 'sak', id: issueId });
  if (!resolved.ok) {
    return { ok: false, status: resolved.status, error: resolved.error };
  }

  const speechText = normalizeNbForTts(resolved.plainText);
  const synth = await synthesizeTts(speechText, voice);
  if (!synth.ok) {
    return { ok: false, status: synth.status, error: synth.error };
  }

  const contentHash = ttsContentHash(speechText, synth.cacheVoiceKey);
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const service = getServiceSupabase();
    await service.from('tts_synthesis_cache').delete().eq('content_hash', contentHash);
  }

  void writeTtsAudioToCache({
    contentHash,
    kind: 'sak',
    contentId: issueId,
    audio: synth.audio,
    cacheVoiceKey: synth.cacheVoiceKey,
  });

  return {
    ok: true,
    bytes: synth.audio,
    cacheVoiceKey: synth.cacheVoiceKey,
    contentHash,
  };
}