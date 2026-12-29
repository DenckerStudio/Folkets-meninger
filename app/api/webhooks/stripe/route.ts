import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { getStripeRuntimeConfig, isStripeWebhookConfigured } from '@/lib/stripe/config';
import {
  getStripeWebhookVerificationClient,
  recordStripeEvent,
} from '@/lib/stripe/subscription';
import { applyStripeWebhookEvent } from '@/lib/stripe/webhook-handler';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!isStripeWebhookConfigured()) {
    return NextResponse.json({ error: 'Stripe-webhook er ikke konfigurert' }, { status: 503 });
  }

  const { webhookSecret: configWebhookSecret } = getStripeRuntimeConfig();
  const stripe = getStripeWebhookVerificationClient();
  if (!stripe || !configWebhookSecret) {
    return NextResponse.json({ error: 'Stripe-webhook er ikke konfigurert' }, { status: 503 });
  }

  const signature = request.headers.get('stripe-signature');
  if (!signature) {
    return NextResponse.json({ error: 'Mangler signatur' }, { status: 400 });
  }

  const payload = await request.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(payload, signature, configWebhookSecret);
  } catch {
    return NextResponse.json({ error: 'Ugyldig Stripe-signatur' }, { status: 400 });
  }

  // Apply BEFORE recording. Recording first caused permanent free-tier stuck state:
  // apply failed → event row existed → Stripe retries returned duplicate:true and never re-applied.
  try {
    await applyStripeWebhookEvent(event);
  } catch (error) {
    console.error('[stripe-webhook] handler failed', event.type, error);
    return NextResponse.json({ error: 'Webhook-behandling feilet' }, { status: 500 });
  }

  const first = await recordStripeEvent(event.id, event.type);
  if (!first) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  return NextResponse.json({ ok: true });
}