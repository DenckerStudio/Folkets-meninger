import { NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/rate-limit';
import { trustedClientIp } from '@/lib/trusted-client-ip';
import { isPiperTtsConfigured } from '@/lib/tts/config';
import { readTtsAudioFromCache, ttsContentHash, writeTtsAudioToCache } from '@/lib/tts/cache';
import { parseTtsContentQuery } from '@/lib/tts/api-query';
import { resolvePublishedTtsContent } from '@/lib/tts/resolve-published-content';
import { normalizeNbForTts } from '@/lib/tts/normalize-nb';
import { synthesizeWithPiper } from '@/lib/tts/synthesize';
import { buildWavAudioResponse } from '@/lib/tts/wav-response';

const AUDIO_CACHE_HEADER = 'public, max-age=3600, stale-while-revalidate=86400';

function readTtsQuery(url: URL) {
  const typeOrKind = url.searchParams.get('kind') ?? url.searchParams.get('type');
  return parseTtsContentQuery({
    kind: typeOrKind,
    id: url.searchParams.get('id'),
    slug: url.searchParams.get('slug'),
  });
}

export async function handleTtsGet(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const parsed = readTtsQuery(url);

  if (!parsed.ok) {
    return NextResponse.json(
      { error: 'Ugyldig forespørsel', available: isPiperTtsConfigured() },
      { status: 400 },
    );
  }

  const ip = trustedClientIp(request);
  const rate = await checkRateLimit(`tts:${ip}`, 30, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { error: 'For mange forespørsler. Prøv igjen om litt.', available: isPiperTtsConfigured() },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } },
    );
  }

  if (!isPiperTtsConfigured()) {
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
  const hash = ttsContentHash(speechText);
  const cached = await readTtsAudioFromCache(hash);
  if (cached) {
    return buildWavAudioResponse(cached, request, {
      'Cache-Control': AUDIO_CACHE_HEADER,
      'X-TTS-Cache': 'hit',
    });
  }

  const synth = await synthesizeWithPiper(speechText);
  if (!synth.ok) {
    return NextResponse.json(
      { error: synth.error, available: false },
      { status: synth.status },
    );
  }

  void writeTtsAudioToCache({
    contentHash: hash,
    kind: resolved.kind,
    contentId: resolved.id,
    audio: synth.audio,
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
  const available = isPiperTtsConfigured();
  return new NextResponse(null, {
    status: available ? 204 : 503,
    headers: { 'X-TTS-Available': available ? '1' : '0' },
  });
}