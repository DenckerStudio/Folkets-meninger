import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import {
  getAdminSakTtsStatus,
  regenerateAdminSakTtsAudio,
} from '@/lib/admin/sak-poll/admin-sak-tts';
import { parseCanoraVoice } from '@/lib/tts/voice';

export const dynamic = 'force-dynamic';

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

  const status = await getAdminSakTtsStatus(issueId, voice);
  if (!status.ok) {
    return NextResponse.json({ error: status.error, configured: false }, { status: status.status });
  }

  const audioPath = `/api/admin/sak-tts/audio?issueId=${encodeURIComponent(issueId)}&voice=${encodeURIComponent(voice)}`;
  return NextResponse.json({
    configured: status.configured,
    cached: status.cached,
    voice: status.voice ?? voice,
    audioPath,
  });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await request.json().catch(() => null)) as {
    issueId?: string;
    voice?: string;
  } | null;
  const issueId = typeof body?.issueId === 'string' ? body.issueId.trim() : '';
  const voice = parseCanoraVoice(body?.voice ?? null);
  if (!issueId) {
    return NextResponse.json({ error: 'Mangler saks-id' }, { status: 400 });
  }

  const result = await regenerateAdminSakTtsAudio(issueId, voice);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    message: 'Ny opplesning er generert og lagret.',
    audioPath: `/api/admin/sak-tts/audio?issueId=${encodeURIComponent(issueId)}&voice=${encodeURIComponent(voice)}&v=${encodeURIComponent(result.contentHash.slice(0, 8))}`,
  });
}