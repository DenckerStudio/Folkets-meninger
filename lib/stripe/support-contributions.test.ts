import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type Stripe from 'stripe';
import {
  applyChargeRefundedOre,
  chargeRefundStripeObjectIds,
  checkoutDonationStripeObjectId,
  insertSupportContributionIdempotent,
  isOneTimeDonationCheckoutSession,
  recordCheckoutDonationContribution,
  recordInvoiceSubscriptionContribution,
  shouldLogStemmePlusInvoice,
} from '@/lib/stripe/support-contributions';

const webhook = readFileSync(
  new URL('../../app/api/webhooks/stripe/route.ts', import.meta.url),
  'utf8',
);
assert.match(webhook, /applyStripeWebhookEvent/);
assert.match(
  readFileSync(new URL('./webhook-handler.ts', import.meta.url), 'utf8'),
  /checkout\.session\.async_payment_succeeded/,
);

assert.equal(
  isOneTimeDonationCheckoutSession({
    mode: 'payment',
    payment_status: 'paid',
    metadata: { kind: 'one_time_donation' },
  } as unknown as Stripe.Checkout.Session),
  true,
);
assert.equal(
  isOneTimeDonationCheckoutSession({
    mode: 'subscription',
    payment_status: 'paid',
    metadata: { kind: 'one_time_donation' },
  } as unknown as Stripe.Checkout.Session),
  false,
);

assert.equal(
  checkoutDonationStripeObjectId({
    id: 'cs_test',
    payment_intent: 'pi_test',
  } as unknown as Stripe.Checkout.Session),
  'pi_test',
);

assert.equal(
  shouldLogStemmePlusInvoice({ amount_paid: 5900, subscription: 'sub_1' } as unknown as Stripe.Invoice),
  true,
);
assert.equal(
  shouldLogStemmePlusInvoice({ amount_paid: 0, subscription: 'sub_1' } as unknown as Stripe.Invoice),
  false,
);

assert.deepEqual(
  chargeRefundStripeObjectIds({
    payment_intent: 'pi_1',
    invoice: 'in_1',
  } as unknown as Stripe.Charge),
  ['pi_1', 'in_1'],
);

type Row = {
  id: string;
  stripe_object_id: string;
  kind: string;
  amount_ore: number;
  refunded_ore: number;
};

function fakeClient(initial: Row[] = []) {
  const rows = [...initial];
  let idSeq = 1;
  return {
    rows,
    from(table: string) {
      assert.equal(table, 'support_contributions');
      return {
        insert(payload: Omit<Row, 'refunded_ore'>) {
          const exists = rows.some((row) => row.stripe_object_id === payload.stripe_object_id);
          if (exists) {
            return { error: { code: '23505', message: 'duplicate' } };
          }
          rows.push({ ...payload, id: `row-${idSeq++}`, refunded_ore: 0 });
          return { error: null };
        },
        select(_cols: string) {
          return {
            eq(col: string, id: string) {
              return {
                async maybeSingle() {
                  const row =
                    col === 'stripe_object_id'
                      ? rows.find((r) => r.stripe_object_id === id)
                      : rows.find((r) => r.id === id);
                  return { data: row ?? null, error: null };
                },
              };
            },
          };
        },
        update(patch: Partial<Row>) {
          return {
            eq(col: string, rowId: string) {
              return {
                eq(col2: string, prevRefunded: number) {
                  const row =
                    col === 'id' && col2 === 'refunded_ore'
                      ? rows.find((r) => r.id === rowId && r.refunded_ore === prevRefunded)
                      : undefined;
                  if (row && patch.refunded_ore != null) {
                    row.refunded_ore = patch.refunded_ore;
                  }
                  return { error: null };
                },
              };
            },
          };
        },
      };
    },
  };
}

async function main() {
  const client = fakeClient();
  assert.equal(
    await insertSupportContributionIdempotent(client as never, {
      stripe_object_id: 'pi_a',
      kind: 'one_time_donation',
      amount_ore: 5000,
      currency: 'nok',
      paid_at: '2026-01-01T00:00:00.000Z',
    }),
    'inserted',
  );
  assert.equal(
    await insertSupportContributionIdempotent(client as never, {
      stripe_object_id: 'pi_a',
      kind: 'one_time_donation',
      amount_ore: 5000,
      currency: 'nok',
      paid_at: '2026-01-01T00:00:00.000Z',
    }),
    'duplicate',
  );

  client.rows.push({
    id: 'row-ref',
    stripe_object_id: 'pi_ref',
    kind: 'one_time_donation',
    amount_ore: 3000,
    refunded_ore: 1000,
  });
  assert.equal(await applyChargeRefundedOre(client as never, ['pi_ref'], 1500), true);
  assert.equal(client.rows[1]?.refunded_ore, 1500);
  assert.equal(await applyChargeRefundedOre(client as never, ['pi_ref'], 1200), true);
  assert.equal(client.rows[1]?.refunded_ore, 1500);

  const donationClient = fakeClient();
  assert.equal(
    await recordCheckoutDonationContribution(
      {
        mode: 'payment',
        payment_status: 'paid',
        metadata: { kind: 'one_time_donation' },
        amount_total: 5900,
        currency: 'nok',
        created: 1_700_000_000,
        id: 'cs_1',
        payment_intent: 'pi_donation',
      } as unknown as Stripe.Checkout.Session,
      donationClient as never,
    ),
    'inserted',
  );

  const invoiceClient = fakeClient();
  assert.equal(
    await recordInvoiceSubscriptionContribution(
      {
        id: 'in_123',
        amount_paid: 5900,
        currency: 'nok',
        subscription: 'sub_1',
        created: 1_700_000_000,
        status_transitions: { paid_at: 1_700_000_000 },
      } as unknown as Stripe.Invoice,
      invoiceClient as never,
    ),
    'inserted',
  );

  console.log('lib/stripe/support-contributions.test.ts: ok');
}

void main();