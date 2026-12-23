import { handleTtsGet, handleTtsHead } from '@/lib/tts/handle-tts-request';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Alias for `/api/tts` — samme opplesning for saks- og bloggsider. */
export async function GET(request: Request) {
  return handleTtsGet(request);
}

export async function HEAD() {
  return handleTtsHead();
}