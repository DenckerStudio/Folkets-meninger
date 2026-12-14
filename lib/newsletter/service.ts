import type { SupabaseClient } from '@supabase/supabase-js';
import {
  generateNewsletterToken,
  hashNewsletterToken,
  isNewsletterConfirmationExpired,
  newsletterConfirmationExpiresAt,
} from '@/lib/newsletter/tokens';

export type NewsletterSubscriberStatus = 'pending' | 'confirmed' | 'unsubscribed';

type SubscriberRow = {
  id: string;
  email: string;
  status: NewsletterSubscriberStatus;
  confirmation_token_hash: string | null;
  confirmation_token_expires_at: string | null;
  unsubscribe_token_hash: string;
  created_at: string;
  confirmed_at: string | null;
  unsubscribed_at: string | null;
};

export type PendingConfirmationEmailPayload = {
  to: string;
  confirmToken: string;
  unsubscribeToken: string;
};

/**
 * Returns email payload when a confirmation message should be sent, or null when
 * the subscribe request should still return the generic OK (already confirmed).
 */
export async function prepareNewsletterSubscribe(
  service: SupabaseClient,
  email: string,
): Promise<PendingConfirmationEmailPayload | null> {
  const confirmToken = generateNewsletterToken();
  const confirmHash = hashNewsletterToken(confirmToken);
  const expiresAt = newsletterConfirmationExpiresAt().toISOString();

  const { data: existing, error: selectError } = await service
    .from('newsletter_subscribers')
    .select('id, status, unsubscribe_token_hash')
    .eq('email', email)
    .maybeSingle();

  if (selectError) {
    throw new Error(selectError.message);
  }

  if (!existing) {
    const unsubscribeToken = generateNewsletterToken();
    const { error: insertError } = await service.from('newsletter_subscribers').insert({
      email,
      status: 'pending',
      confirmation_token_hash: confirmHash,
      confirmation_token_expires_at: expiresAt,
      unsubscribe_token_hash: hashNewsletterToken(unsubscribeToken),
    });
    if (insertError) {
      throw new Error(insertError.message);
    }
    return { to: email, confirmToken, unsubscribeToken };
  }

  const row = existing as Pick<SubscriberRow, 'id' | 'status' | 'unsubscribe_token_hash'>;

  if (row.status === 'confirmed') {
    return null;
  }

  if (row.status === 'unsubscribed') {
    const unsubscribeToken = generateNewsletterToken();
    const { error: updateError } = await service
      .from('newsletter_subscribers')
      .update({
        status: 'pending',
        confirmation_token_hash: confirmHash,
        confirmation_token_expires_at: expiresAt,
        unsubscribe_token_hash: hashNewsletterToken(unsubscribeToken),
        confirmed_at: null,
        unsubscribed_at: null,
      })
      .eq('id', row.id);
    if (updateError) {
      throw new Error(updateError.message);
    }
    return { to: email, confirmToken, unsubscribeToken };
  }

  const unsubscribeToken = generateNewsletterToken();
  const { error: pendingUpdateError } = await service
    .from('newsletter_subscribers')
    .update({
      confirmation_token_hash: confirmHash,
      confirmation_token_expires_at: expiresAt,
      unsubscribe_token_hash: hashNewsletterToken(unsubscribeToken),
    })
    .eq('id', row.id);

  if (pendingUpdateError) {
    throw new Error(pendingUpdateError.message);
  }

  return { to: email, confirmToken, unsubscribeToken };
}

export type NewsletterConfirmResult = 'confirmed' | 'invalid' | 'expired';

export async function confirmNewsletterSubscription(
  service: SupabaseClient,
  token: string,
  nowMs = Date.now(),
): Promise<NewsletterConfirmResult> {
  const hash = hashNewsletterToken(token);
  const { data, error } = await service
    .from('newsletter_subscribers')
    .select('id, status, confirmation_token_expires_at')
    .eq('confirmation_token_hash', hash)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  if (!data) {
    return 'invalid';
  }

  const row = data as Pick<
    SubscriberRow,
    'id' | 'status' | 'confirmation_token_expires_at'
  >;

  if (row.status !== 'pending') {
    return 'invalid';
  }

  if (isNewsletterConfirmationExpired(row.confirmation_token_expires_at, nowMs)) {
    return 'expired';
  }

  const confirmedAt = new Date(nowMs).toISOString();
  const { error: updateError } = await service
    .from('newsletter_subscribers')
    .update({
      status: 'confirmed',
      confirmed_at: confirmedAt,
      confirmation_token_hash: null,
      confirmation_token_expires_at: null,
    })
    .eq('id', row.id);

  if (updateError) {
    throw new Error(updateError.message);
  }

  return 'confirmed';
}

export type NewsletterUnsubscribeResult = 'unsubscribed' | 'invalid';

export async function unsubscribeNewsletter(
  service: SupabaseClient,
  token: string,
  nowMs = Date.now(),
): Promise<NewsletterUnsubscribeResult> {
  const hash = hashNewsletterToken(token);
  const { data, error } = await service
    .from('newsletter_subscribers')
    .select('id, status')
    .eq('unsubscribe_token_hash', hash)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  if (!data) {
    return 'invalid';
  }

  const row = data as Pick<SubscriberRow, 'id' | 'status'>;
  if (row.status === 'unsubscribed') {
    return 'unsubscribed';
  }

  const { error: updateError } = await service
    .from('newsletter_subscribers')
    .update({
      status: 'unsubscribed',
      unsubscribed_at: new Date(nowMs).toISOString(),
      confirmation_token_hash: null,
      confirmation_token_expires_at: null,
    })
    .eq('id', row.id);

  if (updateError) {
    throw new Error(updateError.message);
  }

  return 'unsubscribed';
}