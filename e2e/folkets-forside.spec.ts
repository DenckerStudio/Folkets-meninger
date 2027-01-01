import { test, expect } from '@playwright/test';

test.describe('Folkets forside', () => {
  test('desktop: seksjoner og snarveier', async ({ page }) => {
    const cspErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      const text = msg.text();
      if (/Content Security Policy|CSP|instr_csp/i.test(text)) {
        cspErrors.push(text);
      }
    });

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Aktuelt på Stortinget nå' })).toBeVisible();
    // Optional sections must contain real linked cards when rendered; neither blank
    // sections nor placeholder states are useful on the frontpage.
    for (const [heading, route] of [
      ['frontpage-voteringer', '/dashboard/sak/'],
      ['frontpage-opinions', '/dashboard/folkets-meninger/'],
      ['frontpage-polls', '/dashboard/avstemninger/'],
      ['frontpage-hearings', '/dashboard/horinger/'],
      ['frontpage-analyses', '/blogg/'],
    ]) {
      const section = page.locator(`section[aria-labelledby="${heading}"]`);
      if (await section.count()) {
        await expect(section.locator(`a[href^="${route}"]`).first()).toBeVisible();
      }
    }
    await expect(page.getByText(/Ingen nylige voteringer i perioden|Ingen meninger å vise ennå|Ingen åpne avstemninger akkurat nå|Ingen flere saker å vise her ennå/)).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Utforsk' })).toBeVisible();

    // If there are real votes, every card describes the individual recorded topic,
    // never an outcome badge attached only to a case title.
    const voteCards = page.getByTestId('frontpage-vote-card');
    for (const card of await voteCards.all()) {
      await expect(card.getByRole('heading', { name: /^Votering: / })).toBeVisible();
      await expect(card.getByText(/^Utfall i voteringen: (Vedtatt|Forkastet)$/)).toBeVisible();
      await expect(card.getByText(/^Sak: /)).toBeVisible();
      await expect(card.getByText(/^Voterings-ID [1-9][0-9]*$/)).toBeVisible();
    }
    const featured = page.getByTestId('frontpage-featured');
    const secondary = page.getByTestId('frontpage-secondary-case');
    if (await featured.count() && await secondary.count()) {
      // At desktop width the secondary cards form a row *below* the primary;
      // the hero must no longer stretch beside the height of three stacked cards.
      const featuredBox = await featured.boundingBox();
      expect(featuredBox).not.toBeNull();
      await expect.poll(async () => {
        const boxes = await Promise.all((await secondary.all()).map((card) => card.boundingBox()));
        return !!featuredBox && boxes.every((box) => box && box.y >= featuredBox.y + featuredBox.height) &&
          boxes.every((box) => box && Math.abs(box.y - boxes[0]!.y) < 2);
      }).toBe(true);
    }


    await expect(page.getByRole('link', { name: /Saker/i }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Politikere/i }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Sammenlign partier/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Valgomat/i }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Blogg og analyser/i })).toBeVisible();

    await page.getByRole('link', { name: 'Utforsk avstemninger' }).click();
    await expect(page).toHaveURL(/\/dashboard\/avstemninger/);

    await page.goto('/');
    await page.getByRole('link', { name: 'Delta i diskusjonen' }).click();
    await expect(page).toHaveURL(/\/dashboard\/folkets-meninger/);

    await page.waitForTimeout(800);
    expect(cspErrors).toEqual([]);
  });

  test('mobil: hovedseksjoner uten horisontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Aktuelt på Stortinget nå' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Utforsk' })).toBeVisible();

    const overflow = await page.evaluate(() => {
      const doc = document.documentElement;
      return doc.scrollWidth > doc.clientWidth + 2;
    });
    expect(overflow).toBe(false);
  });
});