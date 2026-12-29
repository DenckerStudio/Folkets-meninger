import type Stripe from 'stripe';
import {
  recordChargeRefundedContribution,
  recordCheckoutDonationContribution,
  recordInvoiceSubscriptionContribution,
} from '@/lib/stripe/support-contributions';
import {
  applyStripeSubscriptionToUser,
  clearStripeSubscription,
  getStripeSubscriptionClient,
} from '@/lib/stripe/subscription';

function userIdFrom(value: unknown): string | null {
  if (!value || typeof value !== 'object') return null;
  const meta = (value as { metadata?: Record<string, unknown> }).metadata;
  const raw = meta?.user_id;
  return typeof raw === 'string' && raw.trim() ? raw.trim() : null;
}

async function recordDonationCheckoutSession(session: Stripe.Checkout.Session): Promise<void> {
  if (session.mode !== 'payment') return;
  await recordCheckoutDonationContribution(session);
}

async function applySubscriptionCheckoutSession(
  stripe: Stripe,
  session: Stripe.Checkout.Session,
): Promise<void> {
  if (session.mode !== 'subscription' || !session.subscription) return;
  const subscriptionId =
    typeof session.subscription === 'string'
      ? session.subscription
      : session.subscription.id;
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  await applyStripeSubscriptionToUser({
    userId: session.client_reference_id || userIdFrom(session) || userIdFrom(subscription),
    customerId: typeof session.customer === 'string' ? session.customer : null,
    subscription,
  });
}

/**
 * Stripe webhook side effects (before idempotency row). Subscription handlers run only
 * when a subscription secret key is configured so donations-only deploys do not call
 * subscription APIs.
 */
export async function applyStripeWebhookEvent(event: Stripe.Event): Promise<void> {
  const subscriptionStripe = getStripeSubscriptionClient();

  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded': {
      const session = event.data.object as Stripe.Checkout.Session;
      await recordDonationCheckoutSession(session);
      if (subscriptionStripe) {
        await applySubscriptionCheckoutSession(subscriptionStripe, session);
      }
      break;
    }
    case 'invoice.paid': {
      if (!subscriptionStripe) break;
      const invoice = event.data.object as Stripe.Invoice;
      await recordInvoiceSubscriptionContribution(invoice);
      break;
    }
    case 'charge.refunded': {
      const charge = event.data.object as Stripe.Charge;
      await recordChargeRefundedContribution(charge);
      break;
    }
    case 'customer.subscription.created':
    case 'customer.subscription.updated': {
      if (!subscriptionStripe) break;
      const subscription = event.data.object as Stripe.Subscription;
      await applyStripeSubscriptionToUser({
        userId: userIdFrom(subscription),
        customerId: typeof subscription.customer === 'string' ? subscription.customer : null,
        subscription,
      });
      break;
    }
    case 'customer.subscription.deleted': {
      if (!subscriptionStripe) break;
      const subscription = event.data.object as Stripe.Subscription;
      const customerId =
        typeof subscription.customer === 'string' ? subscription.customer : null;
      if (customerId) {
        await clearStripeSubscription(customerId);
      }
      break;
    }
    default:
      break;
  }
}