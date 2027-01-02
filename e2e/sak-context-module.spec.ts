import { test, expect } from '@playwright/test';

// Next dev's eval-based bundles are blocked by the real production CSP; opt in only for local dev.
test.use({ bypassCSP: process.env.FM_LOCAL_E2E_DEV_CSP === '1' });
test.skip(process.env.FM_CONTEXT_MODULE_E2E_PAGE !== '1', 'Synthetic case route must be explicitly enabled');
const fixed = new Date('2027-01-02T12:00:00Z');
const path = '/context-module-e2e';
test.beforeEach(async ({page}) => { await page.clock.setFixedTime(fixed); });
test('source-bound example, keyboard, cap, invalid input and no network or storage', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto(path);

  // Decline optional feedback in this isolated synthetic browser before the privacy
  // baseline. The production banner overlays controls on mobile and declining it
  // performs a real hard reload (as on the profile-layout fixture).
  const feedbackBanner = page.getByTestId('formbricks-consent-banner');
  const feedbackConfigured = Boolean(process.env.NEXT_PUBLIC_FORMBRICKS_WORKSPACE_ID?.trim() ||
    process.env.NEXT_PUBLIC_FORMBRICKS_ENVIRONMENT_ID?.trim());
  if (feedbackConfigured || await feedbackBanner.isVisible()) {
    await expect(feedbackBanner).toBeVisible();
    await Promise.all([
      page.waitForEvent('load'),
      feedbackBanner.getByRole('button', { name: 'Nei takk', exact: true }).click(),
    ]);
    await expect(feedbackBanner).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => localStorage.getItem('fm-formbricks-feedback-consent'))).toBe('denied');
  }

  const card = page.getByRole('region',{name:'Hva betyr dette for meg?'});
  await expect(card).toBeVisible();
  await expect(card).toHaveAttribute('data-fm-rybbit-block', '');
  await expect(card).toHaveClass(/rr-block/);
  await expect(card.getByText('10 000 kr',{exact:true})).toHaveCount(2);
  await expect(card.getByText('20 000 kr',{exact:true})).toBeVisible();
  await page.getByRole('link',{name:'For meg',exact:true}).click();
  await expect(page).toHaveURL(/#sak-kontekst$/);
  await page.waitForTimeout(1000);
  const before = await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
  const requests:string[]=[];page.on('request',req=>requests.push(req.url()));
  const field = card.getByLabel('Årslønn som inngår i innskuddsgrunnlaget (kr)');
  await field.fill('750000'); await field.press('Enter');
  await expect(card.getByText('30 000 kr',{exact:true})).toBeVisible();
  await field.fill('9999999'); await card.getByRole('button',{name:'Beregn'}).click();
  await expect(card.getByText(/avgrenset til 12 G/)).toBeVisible();
  await field.fill('-1'); await field.press('Enter');
  await expect(card.getByRole('alert')).toBeVisible();
  await card.getByRole('button',{name:'Tilbakestill eksempel'}).click();
  await expect(field).toHaveValue('500000');
  await card.getByText('Forutsetninger og kilder',{exact:true}).click();
  await expect(card.getByRole('link',{name:'Stortinget – forslagspunkt 8'})).toBeVisible();
  expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(before);
  expect(requests).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});
test('unrelated, unknown, stale and contradictory cases never show either calculator',async({page})=>{
  for(const scenario of ['unrelated','unknown','stale','contradictory','wrong-source']){
    await page.goto(path+'?scenario='+scenario+'&fane=konsekvens#for-deg');
    await expect(page.getByText('Oversikt over saken')).toBeVisible();
    await expect(page).not.toHaveURL(/fane=konsekvens/);
    await expect(page.getByRole('region',{name:'Hva betyr dette for meg?'})).toHaveCount(0);
    await expect(page.getByRole('link',{name:'For meg',exact:true})).toHaveCount(0);
    await expect(page.getByRole('region',{name:'Konsekvens'})).toHaveCount(0);
  }
});
test('expired status hides module and contextual anchor even while page stays open',async({page})=>{
  await page.goto(path);
  await expect(page.getByRole('region',{name:'Hva betyr dette for meg?'})).toBeVisible();
  await page.clock.setFixedTime(new Date('2027-01-02T12:15:01Z'));
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.getByRole('region',{name:'Hva betyr dette for meg?'})).toHaveCount(0);
  await expect(page.getByRole('link',{name:'For meg',exact:true})).toHaveCount(0);
});
test('desktop, dark mode, reduced motion and reload are usable', async({page})=>{
  await page.setViewportSize({width:1280,height:900});
  await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
  await page.goto(path);
  const card=page.getByRole('region',{name:'Hva betyr dette for meg?'});
  await expect(card).toBeVisible();
  const field=card.getByLabel('Årslønn som inngår i innskuddsgrunnlaget (kr)');
  await field.fill('1000');await field.press('Enter');
  await expect(card.getByText('40 kr',{exact:true})).toBeVisible();
  await page.reload();
  await expect(field).toHaveValue('500000');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});
