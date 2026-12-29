import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sub = readFileSync(new URL('./subscription.ts', import.meta.url), 'utf8');

const donationBlock = sub.slice(
  sub.indexOf('export async function createOneTimeDonationCheckoutSession'),
  sub.indexOf('export async function createBillingPortalSession'),
);

assert.match(donationBlock, /submit_type:\s*'pay'/);
assert.match(donationBlock, /managed_payments:\s*\{\s*enabled:\s*false\s*\}/);
assert.match(donationBlock, /Frivillig støtte til Folkets Meninger/);
assert.doesNotMatch(donationBlock, /submit_type:\s*'donate'/);

const stemmeBlock = sub.slice(
  sub.indexOf('export async function createStemmePlusCheckoutSession'),
  sub.indexOf('export async function createOneTimeDonationCheckoutSession'),
);
assert.doesNotMatch(stemmeBlock, /managed_payments/);

console.log('lib/stripe/one-time-donation-checkout.test.ts ok');