import { NextResponse } from 'next/server';
import { getServerSupabase, getUser } from '@/lib/supabase-server';
import { isStripeCheckoutConfigured } from '@/lib/stripe/config';
import { parseStemmePlusSubscriptionAmountNok } from '@/lib/stemme-plus/amount-nok';
import { blockIfStemmePlusPurchasesPaused } from '@/lib/stemme-plus/purchase-guard';
import { createStemmePlusCheckoutSession } from '@/lib/stripe/subscription';
import { ownUserHasStemmePlus, readUserSubscription } from '@/lib/stemme-plus/service';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const paused = blockIfStemmePlusPurchasesPaused();
  if (paused) return paused;

  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: 'Du må være logget inn' }, { status: 401 });
  }

  if (!isStripeCheckoutConfigured()) {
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

  const parsed = parseStemmePlusSubscriptionAmountNok(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const alreadyPlus = await ownUserHasStemmePlus(user.id);
  if (alreadyPlus) {
    return NextResponse.json({ error: 'Du har allerede Stemme+' }, { status: 409 });
  }

  const result = await createStemmePlusCheckoutSession({
    userId: user.id,
    email: user.email ?? null,
    amountNok: parsed.amountNok,
  });

  if ('error' in result) {
    return NextResponse.json({ error: result.error, configured: false }, { status: result.status });
  }

  return NextResponse.json({ url: result.url, configured: true });
}

export async function GET() {
  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Du må være logget inn' }, { status: 401 });
  }

  const row = await readUserSubscription(supabase, user.id);

  return NextResponse.json({
    configured: isStripeCheckoutConfigured(),
    hasCustomer: Boolean(row.stripe_customer_id),
  });
}
