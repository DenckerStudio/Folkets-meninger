import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

let scriptSource: string | null = null;

export async function GET() {
  try {
    if (!scriptSource) {
      const scriptPath = path.join(process.cwd(), 'node_modules/cap-widget/cap.min.js');
      scriptSource = await readFile(scriptPath, 'utf8');
    }
    return new NextResponse(scriptSource, {
      headers: {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': 'public, max-age=86400, immutable',
      },
    });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}