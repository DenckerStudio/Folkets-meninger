import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { isTtsConfigured } from '@/lib/tts/config';
import { ttsContentHash, writeTtsAudioToCache } from '@/lib/tts/cache';
import { readCachedTtsAudio } from '@/lib/tts/read-cached-audio';
import { normalizeNbForTts } from '@/lib/tts/normalize-nb';
import { resolvePublishedTtsContent } from '@/lib/tts/resolve-published-content';
import { synthesizeTts } from '@/lib/tts/synthesize';
import { buildWavAudioResponse } from '@/lib/tts/wav-response';
import { parseCanoraVoice } from '@/lib/tts/voice';

export const dynamic = 'force-dynamic';

const AUDIO_CACHE_HEADER = 'private, max-age=300';

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const url = new URL(request.url);
  const issueId = url.searchParams.get('issueId')?.trim() ?? '';
  const voice = parseCanoraVoice(url.searchParams.get('voice'));
  if (!issueId) {
    return NextResponse.json({ error: 'Mangler saks-id' }, { status: 400 });
  }

  if (!isTtsConfigured()) {
    return NextResponse.json(
      { error: 'Opplesning er ikke tilgjengelig akkurat nå' },
      { status: 503 },
    );
  }

  const resolved = await resolvePublishedTtsContent({ kind: 'sak', id: issueId });
  if (!resolved.ok) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }

  const speechText = normalizeNbForTts(resolved.plainText);
  const cached = await readCachedTtsAudio(speechText, voice);
  if (cached) {
    return buildWavAudioResponse(cached, request, {
      'Cache-Control': AUDIO_CACHE_HEADER,
      'X-TTS-Cache': 'hit',
    });
  }

  const synth = await synthesizeTts(speechText, voice);
  if (!synth.ok) {
    return NextResponse.json({ error: synth.error }, { status: synth.status });
  }

  const contentHash = ttsContentHash(speechText, synth.cacheVoiceKey);
  void writeTtsAudioToCache({
    contentHash,
    kind: 'sak',
    contentId: issueId,
    audio: synth.audio,
    cacheVoiceKey: synth.cacheVoiceKey,
  });

  return buildWavAudioResponse(synth.audio, request, {
    'Cache-Control': AUDIO_CACHE_HEADER,
    'X-TTS-Cache': 'miss',
  });
}