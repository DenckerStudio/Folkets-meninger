import { NextResponse } from 'next/server';
import { getUser } from '@/lib/supabase-server';
import { parseOneTimeDonationAmountNok } from '@/lib/stemme-plus/amount-nok';
import { isStripeDonationCheckoutConfigured } from '@/lib/stripe/config';
import {
  isPublicDonationsEnabled,
  PUBLIC_DONATIONS_DISABLED_MESSAGE,
} from '@/lib/product/flags';
import { createOneTimeDonationCheckoutSession } from '@/lib/stripe/subscription';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!isPublicDonationsEnabled()) {
    return NextResponse.json(
      { configured: false, error: PUBLIC_DONATIONS_DISABLED_MESSAGE },
      { status: 503 },
    );
  }

  if (!isStripeDonationCheckoutConfigured()) {
    return NextResponse.json(
      {
        configured: false,
        error: 'Betaling er ikke tilgjengelig akkurat nå. Prøv igjen senere.',
      },
      { status: 503 },
    );
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const parsed = parseOneTimeDonationAmountNok(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const user = await getUser();

  const result = await createOneTimeDonationCheckoutSession({
    amountNok: parsed.amountNok,
    userId: user?.id ?? null,
    email: user?.email ?? null,
  });

  if ('error' in result) {
    return NextResponse.json({ error: result.error, configured: false }, { status: result.status });
  }

  return NextResponse.json({ url: result.url, configured: true });
}