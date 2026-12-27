import { NextResponse } from 'next/server';
import { byokStorageReady, getByokMeta } from '@/lib/byok/service';
import {
  isAiChatEnabled,
  isPublicDonationsEnabled,
  isStemmePlusProductPaused,
  isUserByokEnabled,
} from '@/lib/product/flags';
import { isStripeDonationCheckoutConfigured, isStripeSubscriptionCheckoutConfigured } from '@/lib/stripe/config';
import { STEMME_PLUS_MONTHLY_PRICE_NOK } from '@/lib/stemme-plus/constants';
import { readUserSubscription } from '@/lib/stemme-plus/service';
import { isStemmePlusActive } from '@/lib/stemme-plus/tier';
import { getServerSupabase } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Ikke innlogget' }, { status: 401 });
  }

  const row = await readUserSubscription(supabase, user.id);
  const active = isStemmePlusActive(row);
  const paused = isStemmePlusProductPaused();
  const byokUserEnabled = isUserByokEnabled();
  const meta = active || byokUserEnabled ? await getByokMeta(user.id, supabase) : null;

  const premiumUnlocked = active || paused;

  return NextResponse.json({
    tier: active ? 'stemme_plus' : 'free',
    premium_features_unlocked: premiumUnlocked,
    stemme_plus_paused: paused,
    ai_chat_enabled: isAiChatEnabled(),
    user_byok_enabled: byokUserEnabled,
    public_donations_enabled: isPublicDonationsEnabled(),
    subscription_status: row.subscription_status ?? null,
    subscription_period_end: row.subscription_period_end ?? null,
    monthly_price_nok: STEMME_PLUS_MONTHLY_PRICE_NOK,
    checkout_configured: isStripeSubscriptionCheckoutConfigured() && !paused,
    donations_checkout_configured:
      isStripeDonationCheckoutConfigured() && isPublicDonationsEnabled(),
    purchases_paused: paused,
    has_stripe_customer: Boolean(row.stripe_customer_id),
    byok_encryption_ready: byokStorageReady(),
    has_byok: Boolean(meta) && byokUserEnabled,
    byok: meta && byokUserEnabled
      ? {
          provider: meta.provider,
          model: meta.model,
          key_last4: meta.keyLast4,
        }
      : null,
  });
}