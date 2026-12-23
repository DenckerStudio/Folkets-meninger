import { test, expect } from '@playwright/test';
import { solveHashwxChallenge } from '../lib/cap/solve-hashwx';

type ChallengeResponse = {
  token: string;
  format: number;
  challenges: Array<{ protocol: string; payload: { c: string; d: number; n: number } }>;
};

async function redeemCapToken(
  request: import('@playwright/test').APIRequestContext,
  action: string,
): Promise<string> {
  const challengeRes = await request.post(`/api/cap/challenge?action=${encodeURIComponent(action)}`);
  expect(challengeRes.status()).toBe(200);
  const challenge = (await challengeRes.json()) as ChallengeResponse;
  expect(challenge.format).toBe(2);

  const solutions = [];
  for (const entry of challenge.challenges) {
    if (entry.protocol === 'hashwx') {
      const solved = await solveHashwxChallenge(entry.payload);
      expect(solved).toBeTruthy();
      solutions.push({ nonce: solved!.nonce });
    }
  }

  const redeemRes = await request.post('/api/cap/redeem', {
    data: { token: challenge.token, solutions },
  });
  expect(redeemRes.status()).toBe(200);
  const redeem = (await redeemRes.json()) as { success: boolean; token: string };
  expect(redeem.success).toBe(true);
  expect(redeem.token.length).toBeGreaterThan(10);
  return redeem.token;
}

test.describe('Cap.js bot protection', () => {
  test('newsletter subscribe without capToken returns 403', async ({ request }) => {
    const res = await request.post('/api/newsletter/subscribe', {
      data: {
        email: 'cap-test@example.com',
        consent: true,
        company: '',
      },
    });
    expect(res.status()).toBe(403);
    const body = (await res.json()) as { error?: string };
    expect(body.error).toMatch(/menneske/i);
  });

  test('contact without capToken returns 403', async ({ request }) => {
    const res = await request.post('/api/contact', {
      data: {
        name: 'Cap Test',
        email: 'cap-test@example.com',
        message: 'Dette er en testmelding med nok tegn.',
        category: 'generelt',
        company: '',
      },
    });
    expect(res.status()).toBe(403);
  });

  test('feedback without capToken returns 403', async ({ request }) => {
    const res = await request.post('/api/feedback', {
      data: {
        email: 'cap-test@example.com',
        message: 'Dette er et testinnspill med tilstrekkelig lengde.',
        category: 'annet',
        company: '',
      },
    });
    expect(res.status()).toBe(403);
  });

  test('challenge + redeem yields a single-use token', async ({ request }) => {
    const token = await redeemCapToken(request, 'newsletter');

    const okRes = await request.post('/api/newsletter/subscribe', {
      data: {
        email: 'cap-flow@example.com',
        consent: true,
        company: '',
        capToken: token,
      },
    });
    expect(okRes.status()).not.toBe(403);

    const replayRes = await request.post('/api/newsletter/subscribe', {
      data: {
        email: 'cap-flow-replay@example.com',
        consent: true,
        company: '',
        capToken: token,
      },
    });
    expect(replayRes.status()).toBe(403);
  });

  test('nyhetsbrev page renders cap-widget without CSP console errors', async ({ page }) => {
    const cspErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() !== 'error') {
        return;
      }
      const text = msg.text();
      if (/Content Security Policy|CSP|instr_csp/i.test(text)) {
        cspErrors.push(text);
      }
    });

    await page.goto('/nyhetsbrev');
    await expect(page.locator('cap-widget')).toBeVisible();
    await page.waitForTimeout(1_500);
    expect(cspErrors).toEqual([]);
  });
});