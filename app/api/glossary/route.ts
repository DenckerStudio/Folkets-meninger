import { NextResponse } from 'next/server';
import { POLITICAL_GLOSSARY_REVALIDATE_SECONDS } from '@/lib/glossary/constants';
import { getActiveGlossaryTerms } from '@/lib/glossary/get-active-terms';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const terms = await getActiveGlossaryTerms();
    return NextResponse.json(
      { terms },
      {
        headers: {
          'Cache-Control': `public, s-maxage=${POLITICAL_GLOSSARY_REVALIDATE_SECONDS}, stale-while-revalidate=600`,
        },
      },
    );
  } catch {
    return NextResponse.json(
      { terms: [], error: 'last_feil' },
      {
        status: 500,
        headers: { 'Cache-Control': 'no-store' },
      },
    );
  }
}