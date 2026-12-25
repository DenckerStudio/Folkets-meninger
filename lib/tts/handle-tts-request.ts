import { NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/rate-limit';
import { trustedClientIp } from '@/lib/trusted-client-ip';
import {
  isCanoraTtsConfigured,
  isPiperTtsConfigured,
  isTtsConfigured,
  PIPER_VOICE_NO_NB,
} from '@/lib/tts/config';
import {
  readTtsAudioFromCache,
  ttsContentHash,
  ttsRequestCacheVoiceKey,
  writeTtsAudioToCache,
} from '@/lib/tts/cache';
import { parseTtsContentQuery } from '@/lib/tts/api-query';
import { normalizeNbForTts } from '@/lib/tts/normalize-nb';
import { resolvePublishedTtsContent } from '@/lib/tts/resolve-published-content';
import { synthesizeTts } from '@/lib/tts/synthesize';
import { buildWavAudioResponse } from '@/lib/tts/wav-response';

const AUDIO_CACHE_HEADER = 'public, max-age=3600, stale-while-revalidate=86400';

function readTtsQuery(url: URL) {
  const typeOrKind = url.searchParams.get('kind') ?? url.searchParams.get('type');
  return parseTtsContentQuery({
    kind: typeOrKind,
    id: url.searchParams.get('id'),
    slug: url.searchParams.get('slug'),
    voice: url.searchParams.get('voice'),
  });
}

async function readCachedAudio(
  speechText: string,
  canoraVoice: Parameters<typeof ttsRequestCacheVoiceKey>[0],
): Promise<Uint8Array | null> {
  if (isCanoraTtsConfigured()) {
    const canoraKey = ttsRequestCacheVoiceKey(canoraVoice, true);
    const canoraHash = ttsContentHash(speechText, canoraKey);
    const hit = await readTtsAudioFromCache(canoraHash);
    if (hit) return hit;
  }

  if (isPiperTtsConfigured()) {
    const piperHash = ttsContentHash(speechText, PIPER_VOICE_NO_NB);
    return readTtsAudioFromCache(piperHash);
  }

  return null;
}

export async function handleTtsGet(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const parsed = readTtsQuery(url);

  if (!parsed.ok) {
    return NextResponse.json(
      { error: 'Ugyldig forespørsel', available: isTtsConfigured() },
      { status: 400 },
    );
  }

  const ip = trustedClientIp(request);
  const rate = await checkRateLimit(`tts:${ip}`, 30, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { error: 'For mange forespørsler. Prøv igjen om litt.', available: isTtsConfigured() },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } },
    );
  }

  if (!isTtsConfigured()) {
    return NextResponse.json(
      { error: 'Opplesning er ikke tilgjengelig akkurat nå', available: false },
      { status: 503 },
    );
  }

  const resolved = await resolvePublishedTtsContent({ kind: parsed.kind, id: parsed.id });
  if (!resolved.ok) {
    return NextResponse.json(
      { error: resolved.error, available: true },
      { status: resolved.status },
    );
  }

  const speechText = normalizeNbForTts(resolved.plainText);
  const cached = await readCachedAudio(speechText, parsed.voice);
  if (cached) {
    return buildWavAudioResponse(cached, request, {
      'Cache-Control': AUDIO_CACHE_HEADER,
      'X-TTS-Cache': 'hit',
    });
  }

  const synth = await synthesizeTts(speechText, parsed.voice);
  if (!synth.ok) {
    return NextResponse.json(
      { error: synth.error, available: false },
      { status: synth.status },
    );
  }

  const contentHash = ttsContentHash(speechText, synth.cacheVoiceKey);
  void writeTtsAudioToCache({
    contentHash,
    kind: resolved.kind,
    contentId: resolved.id,
    audio: synth.audio,
    cacheVoiceKey: synth.cacheVoiceKey,
  });

  const contentType =
    synth.contentType.includes('audio') ? synth.contentType : 'audio/wav';
  return buildWavAudioResponse(synth.audio, request, {
    'Cache-Control': AUDIO_CACHE_HEADER,
    'X-TTS-Cache': 'miss',
    ...(contentType !== 'audio/wav' ? { 'Content-Type': contentType } : {}),
  });
}

/** Lightweight status for UI (no synthesis). */
export function handleTtsHead(): Response {
  const available = isTtsConfigured();
  return new NextResponse(null, {
    status: available ? 204 : 503,
    headers: { 'X-TTS-Available': available ? '1' : '0' },
  });
}