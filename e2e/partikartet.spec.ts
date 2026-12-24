import { test, expect } from '@playwright/test';
import type { PartikartetPayload } from '../lib/partikartet/types';

const MOCK_PARTY_IDS = ['A', 'H', 'FrP'] as const;

function mockRankings() {
  const empty = { allies: [], opposites: [] };
  return Object.fromEntries(MOCK_PARTY_IDS.map((id) => [id, empty]));
}

function mockMainPayload(): PartikartetPayload {
  const cell = { comparable: 12, agree: 9, agreementPercent: 75 };
  return {
    ok: true,
    filters: {
      period: 'current_session',
      sessionId: '2024-2025',
      committee: null,
      topic: null,
    },
    filtersLabel: {
      period: 'Inneværende stortingsperiode',
      committee: null,
      topic: null,
      sessionId: '2024-2025',
    },
    methodology: 'Testmetode',
    partyIds: [...MOCK_PARTY_IDS],
    matrix: {
      'A:H': cell,
      'A:FrP': { comparable: 10, agree: 4, agreementPercent: 40 },
      'FrP:H': { comparable: 11, agree: 6, agreementPercent: 55 },
    },
    rankingsByParty: mockRankings(),
    crossBlocSurprises: [],
    filterOptions: { sessions: [], committees: [], topics: [] },
    issuesScanned: 50,
    voteringsEvaluated: 50,
    comparableVoteringer: 40,
    empty: false,
    emptyMessage: null,
    pairDetail: null,
  };
}

function mockPairPayload(): PartikartetPayload {
  const main = mockMainPayload();
  return {
    ...main,
    pairDetail: {
      partyA: 'A',
      partyB: 'H',
      stats: main.matrix['A:H']!,
      agreedExamples: [
        {
          issueId: '12345',
          sakTitle: 'Mock sak der partiene stemte likt',
          voteringId: 'v1',
          voteringTema: 'Innstillingen',
          votedAtIso: '2026-01-10T12:00:00.000Z',
          partyA: 'A',
          partyB: 'H',
          voteA: 'for',
          voteB: 'for',
        },
      ],
      disagreedExamples: [],
    },
  };
}

test.describe('Offentlig partikartet', () => {
  test('side laster uten innloggingsvegg og viser enighetskart', async ({ page }) => {
    test.setTimeout(180_000);

    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      const text = msg.text();
      if (/Content Security Policy|CSP|instr_csp/i.test(text)) {
        consoleErrors.push(text);
        return;
      }
      if (/Failed to load resource|favicon/i.test(text)) return;
      consoleErrors.push(text);
    });

    await page.goto('/dashboard/partikartet');
    await expect(page).not.toHaveURL(/auth\/login/);
    await expect(page.getByRole('heading', { name: /^Partikartet$/i }).first()).toBeVisible();
    await expect(page.getByTestId('partikartet-root')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Enighetskart' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Allianser og motpoler' })).toBeVisible();

    await expect(
      page.getByTestId('partikartet-matrix').or(page.getByTestId('partikartet-matrix-mobile')),
    ).toBeVisible({ timeout: 150_000 });

    await page.waitForTimeout(800);
    expect(consoleErrors).toEqual([]);
  });

  test('celleklikk henter par-detaljer uten nytt hoved-API-kall', async ({ page }) => {
    test.setTimeout(120_000);

    let mainApiCallsWithoutPair = 0;
    let pairApiCalls = 0;

    await page.route(/\/api\/dashboard\/partikartet(\?|$)/, async (route) => {
      const url = route.request().url();
      if (url.includes('pairA=') && url.includes('pairB=')) {
        pairApiCalls += 1;
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(mockPairPayload()),
        });
        return;
      }
      mainApiCallsWithoutPair += 1;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockMainPayload()),
      });
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/dashboard/partikartet');
    await expect(page.getByTestId('partikartet-matrix')).toBeVisible({ timeout: 60_000 });

    const mainCallsBeforeClick = mainApiCallsWithoutPair;

    const matrix = page.getByTestId('partikartet-matrix');
    const cell = matrix.locator('tbody button:has-text("%")').first();
    await expect(cell).toBeVisible();
    await cell.click();

    await expect(page).toHaveURL(/pairA=/);
    await expect(page.getByTestId('partikartet-pair-detail')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('link', { name: 'Mock sak der partiene stemte likt' })).toBeVisible();

    expect(mainApiCallsWithoutPair).toBe(mainCallsBeforeClick);
    expect(pairApiCalls).toBeGreaterThanOrEqual(1);
  });
});