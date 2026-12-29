import { NextResponse } from 'next/server';
import { getUser } from '@/lib/supabase-server';
import { parseOneTimeDonationAmountNok } from '@/lib/stemme-plus/amount-nok';
import { isStripeDonationCheckoutConfigured } from '@/lib/stripe/config';
import {
  isPublicDonationsEnabled,
  PUBLIC_DONATIONS_DISABLED_MESSAGE,
} from '@/lib/product/flags';
import { checkRateLimit } from '@/lib/rate-limit';
import { createOneTimeDonationCheckoutSession } from '@/lib/stripe/subscription';
import { trustedClientIp } from '@/lib/trusted-client-ip';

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

  const ip = trustedClientIp(request);
  const ipRate = await checkRateLimit(`stemme-plus-donate:ip:${ip}`, 10, 60_000);
  if (!ipRate.ok) {
    return NextResponse.json(
      { error: 'For mange forespørsler. Prøv igjen om litt.' },
      { status: 429, headers: { 'Retry-After': String(ipRate.retryAfterSeconds) } },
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
  if (user) {
    const userRate = await checkRateLimit(`stemme-plus-donate:user:${user.id}`, 5, 60_000);
    if (!userRate.ok) {
      return NextResponse.json(
        { error: 'Du har sendt for mange betalingsforespørsler. Vent litt.' },
        { status: 429, headers: { 'Retry-After': String(userRate.retryAfterSeconds) } },
      );
    }
  }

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
