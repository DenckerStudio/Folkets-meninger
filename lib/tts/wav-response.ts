export type ParsedByteRange =
  | { kind: 'full' }
  | { kind: 'partial'; start: number; end: number }
  | { kind: 'unsatisfiable' };

/** Parses a single `Range: bytes=…` value for static WAV bodies. */
export function parseWavByteRange(rangeHeader: string | null, size: number): ParsedByteRange {
  if (!rangeHeader?.startsWith('bytes=') || size <= 0) {
    return { kind: 'full' };
  }
  const spec = rangeHeader.slice(6).trim().split(',')[0]?.trim();
  if (!spec?.includes('-')) {
    return { kind: 'unsatisfiable' };
  }
  const dash = spec.indexOf('-');
  const startStr = spec.slice(0, dash);
  const endStr = spec.slice(dash + 1);

  let start: number;
  let end: number;
  if (startStr === '') {
    const suffix = Number(endStr);
    if (!Number.isFinite(suffix) || suffix <= 0) {
      return { kind: 'unsatisfiable' };
    }
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(startStr);
    end = endStr === '' ? size - 1 : Number(endStr);
  }

  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start > end || start >= size) {
    return { kind: 'unsatisfiable' };
  }
  end = Math.min(end, size - 1);
  return { kind: 'partial', start, end };
}

export function wavAudioResponseHeaders(
  size: number,
  extra: Record<string, string> = {},
): Record<string, string> {
  return {
    'Content-Type': 'audio/wav',
    'Content-Length': String(size),
    'Accept-Ranges': 'bytes',
    ...extra,
  };
}

export function buildWavAudioResponse(
  audio: Uint8Array,
  request: Request,
  extra: Record<string, string> = {},
): Response {
  const size = audio.byteLength;
  const parsed = parseWavByteRange(request.headers.get('range'), size);

  if (parsed.kind === 'unsatisfiable') {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${size}` },
    });
  }

  if (parsed.kind === 'partial') {
    const chunk = audio.subarray(parsed.start, parsed.end + 1);
    return new Response(Buffer.from(chunk), {
      status: 206,
      headers: wavAudioResponseHeaders(chunk.byteLength, {
        ...extra,
        'Content-Range': `bytes ${parsed.start}-${parsed.end}/${size}`,
      }),
    });
  }

  return new Response(Buffer.from(audio), {
    status: 200,
    headers: wavAudioResponseHeaders(size, extra),
  });
}