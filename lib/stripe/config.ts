/**
 * Stripe checkout for Stemme+ and engangsdonasjoner on fm-web (Coolify).
 * Subscription and donations can use separate secret keys so donasjoner can
 * be enabled without opening Stemme+ checkout.
 */
export type StripeRuntimeConfig = {
  /** @deprecated Prefer subscriptionCheckoutConfigured */
  checkoutConfigured: boolean;
  subscriptionCheckoutConfigured: boolean;
  donationsCheckoutConfigured: boolean;
  webhookConfigured: boolean;
  /** Subscription + portal + webhooks (fallback: STRIPE_SECRET_KEY) */
  subscriptionSecretKey: string | null;
  /** One-time donations only (fallback: STRIPE_SECRET_KEY) */
  donationsSecretKey: string | null;
  webhookSecret: string | null;
  priceId: string | null;
  publishableKey: string | null;
};

function readEnvKey(name: string): string | null {
  const value = process.env[name]?.trim();
  return value || null;
}

export function getStripeRuntimeConfig(): StripeRuntimeConfig {
  const legacySecret = readEnvKey('STRIPE_SECRET_KEY');
  const subscriptionSecretKey =
    readEnvKey('STRIPE_SUBSCRIPTION_SECRET_KEY') ?? legacySecret;
  const donationsSecretKey = readEnvKey('STRIPE_DONATIONS_SECRET_KEY') ?? legacySecret;
  const webhookSecret = readEnvKey('STRIPE_WEBHOOK_SECRET');
  const priceId = readEnvKey('STRIPE_STEMME_PLUS_PRICE_ID');
  const publishableKey = readEnvKey('NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY');

  const subscriptionCheckoutConfigured = Boolean(subscriptionSecretKey);
  const donationsCheckoutConfigured = Boolean(donationsSecretKey);

  return {
    checkoutConfigured: subscriptionCheckoutConfigured,
    subscriptionCheckoutConfigured,
    donationsCheckoutConfigured,
    webhookConfigured: Boolean(
      webhookSecret && (subscriptionSecretKey || donationsSecretKey),
    ),
    subscriptionSecretKey,
    donationsSecretKey,
    webhookSecret,
    priceId,
    publishableKey,
  };
}

/** Stemme+ subscription checkout (not donations). */
export function isStripeSubscriptionCheckoutConfigured(): boolean {
  return getStripeRuntimeConfig().subscriptionCheckoutConfigured;
}

/** Public one-time donation checkout (`/stott`, donate API). */
export function isStripeDonationCheckoutConfigured(): boolean {
  return getStripeRuntimeConfig().donationsCheckoutConfigured;
}

export function isStripeWebhookConfigured(): boolean {
  return getStripeRuntimeConfig().webhookConfigured;
}

/** @deprecated Use isStripeSubscriptionCheckoutConfigured */
export function isStripeCheckoutConfigured(): boolean {
  return isStripeSubscriptionCheckoutConfigured();
}

/** Canonical public site for Stripe Checkout/portal return URLs. */
export const STEMME_PLUS_DEFAULT_APP_BASE_URL = 'https://www.folkets-meninger.no';

/**
 * Prefer NEXT_PUBLIC_APP_URL when it is a valid http(s) URL; otherwise fall back
 * to the canonical www host so Checkout never returns users to a different origin.
 */
export function getStemmePlusAppBaseUrl(
  envValue: string | undefined = process.env.NEXT_PUBLIC_APP_URL,
): string {
  const raw = envValue?.trim();
  if (!raw) return STEMME_PLUS_DEFAULT_APP_BASE_URL;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return STEMME_PLUS_DEFAULT_APP_BASE_URL;
    }
    return url.origin;
  } catch {
    return STEMME_PLUS_DEFAULT_APP_BASE_URL;
  }
}