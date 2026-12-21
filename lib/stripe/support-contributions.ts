import type Stripe from 'stripe';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getServiceSupabase } from '@/lib/supabase';

export type SupportContributionKind = 'stemme_plus_subscription' | 'one_time_donation';

export type SupportContributionInsert = {
  stripe_object_id: string;
  kind: SupportContributionKind;
  amount_ore: number;
  currency: string;
  paid_at: string;
};

export function isOneTimeDonationCheckoutSession(session: Stripe.Checkout.Session): boolean {
  return (
    session.mode === 'payment' &&
    session.metadata?.kind === 'one_time_donation' &&
    session.payment_status === 'paid'
  );
}

export function checkoutDonationStripeObjectId(session: Stripe.Checkout.Session): string {
  const pi = session.payment_intent;
  if (typeof pi === 'string' && pi.trim()) {
    return pi.trim();
  }
  if (pi && typeof pi === 'object' && 'id' in pi && typeof pi.id === 'string') {
    return pi.id;
  }
  return session.id;
}

type InvoiceWithSubscription = Stripe.Invoice & {
  subscription?: string | Stripe.Subscription | null;
};

export function shouldLogStemmePlusInvoice(invoice: Stripe.Invoice): boolean {
  if (invoice.amount_paid <= 0) return false;
  const subscription = (invoice as InvoiceWithSubscription).subscription;
  return Boolean(subscription);
}

export function invoicePaidAtIso(invoice: Stripe.Invoice): string {
  const unix =
    typeof invoice.status_transitions?.paid_at === 'number'
      ? invoice.status_transitions.paid_at
      : invoice.created;
  return new Date(unix * 1000).toISOString();
}

export function chargeRefundStripeObjectIds(charge: Stripe.Charge): string[] {
  const ids: string[] = [];
  const pi = charge.payment_intent;
  if (typeof pi === 'string' && pi.trim()) {
    ids.push(pi.trim());
  }
  const invoiceId = (charge as Stripe.Charge & { invoice?: string | null }).invoice;
  if (typeof invoiceId === 'string' && invoiceId.trim()) {
    ids.push(invoiceId.trim());
  }
  return ids;
}

export async function insertSupportContributionIdempotent(
  client: SupabaseClient,
  row: SupportContributionInsert,
): Promise<'inserted' | 'duplicate'> {
  const { error } = await client.from('support_contributions').insert({
    stripe_object_id: row.stripe_object_id,
    kind: row.kind,
    amount_ore: row.amount_ore,
    currency: row.currency,
    paid_at: row.paid_at,
  });
  if (error) {
    if (error.code === '23505') {
      return 'duplicate';
    }
    throw error;
  }
  return 'inserted';
}

export async function applyChargeRefundedOre(
  client: SupabaseClient,
  stripeObjectIds: string[],
  refundedOre: number,
): Promise<boolean> {
  let updated = false;
  for (const id of stripeObjectIds) {
    const { data, error } = await client
      .from('support_contributions')
      .select('id, refunded_ore')
      .eq('stripe_object_id', id)
      .maybeSingle();
    if (error) throw error;
    if (!data) continue;

    const nextRefunded = Math.max(data.refunded_ore ?? 0, refundedOre);
    const { error: updateError } = await client
      .from('support_contributions')
      .update({ refunded_ore: nextRefunded })
      .eq('id', data.id)
      .eq('refunded_ore', data.refunded_ore);
    if (updateError) throw updateError;
    updated = true;
  }
  return updated;
}

export async function recordCheckoutDonationContribution(
  session: Stripe.Checkout.Session,
  client: SupabaseClient = getServiceSupabase(),
): Promise<'inserted' | 'duplicate' | 'skipped'> {
  if (!isOneTimeDonationCheckoutSession(session)) {
    return 'skipped';
  }
  const amountTotal = session.amount_total ?? 0;
  if (amountTotal <= 0) {
    return 'skipped';
  }
  return insertSupportContributionIdempotent(client, {
    stripe_object_id: checkoutDonationStripeObjectId(session),
    kind: 'one_time_donation',
    amount_ore: amountTotal,
    currency: (session.currency ?? 'nok').toLowerCase(),
    paid_at: new Date((session.created ?? Math.floor(Date.now() / 1000)) * 1000).toISOString(),
  });
}

export async function recordInvoiceSubscriptionContribution(
  invoice: Stripe.Invoice,
  client: SupabaseClient = getServiceSupabase(),
): Promise<'inserted' | 'duplicate' | 'skipped'> {
  if (!shouldLogStemmePlusInvoice(invoice)) {
    return 'skipped';
  }
  return insertSupportContributionIdempotent(client, {
    stripe_object_id: invoice.id,
    kind: 'stemme_plus_subscription',
    amount_ore: invoice.amount_paid,
    currency: (invoice.currency ?? 'nok').toLowerCase(),
    paid_at: invoicePaidAtIso(invoice),
  });
}

export async function recordChargeRefundedContribution(
  charge: Stripe.Charge,
  client: SupabaseClient = getServiceSupabase(),
): Promise<boolean> {
  const refundedOre = charge.amount_refunded ?? 0;
  if (refundedOre <= 0) {
    return false;
  }
  const ids = chargeRefundStripeObjectIds(charge);
  if (ids.length === 0) {
    return false;
  }
  return applyChargeRefundedOre(client, ids, refundedOre);
}