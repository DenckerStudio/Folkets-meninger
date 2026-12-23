import { handleTtsGet, handleTtsHead } from '@/lib/tts/handle-tts-request';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: Request) {
  return handleTtsGet(request);
}

export async function HEAD() {
  return handleTtsHead();
}