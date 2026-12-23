import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

let wasmBytes: Buffer | null = null;

export async function GET() {
  try {
    if (!wasmBytes) {
      const wasmPath = path.join(process.cwd(), 'node_modules/capjs-core/src/hashwx.wasm');
      wasmBytes = await readFile(wasmPath);
    }
    return new NextResponse(new Uint8Array(wasmBytes), {
      headers: {
        'Content-Type': 'application/wasm',
        'Cache-Control': 'public, max-age=86400, immutable',
      },
    });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}