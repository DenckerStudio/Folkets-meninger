import { test, expect, type Page } from '@playwright/test';

test.use({ bypassCSP: process.env.FM_LOCAL_E2E_DEV_CSP === '1' });
test.skip(process.env.FM_POLL_JOURNEY_E2E_PAGE !== '1', 'Explicit opt-in synthetic route');
const path = '/poll-journey-e2e';

async function declineOptionalFeedback(page: Page) {
  await expect(page.getByTestId('poll-journey-fixture')).toHaveAttribute('data-hydrated', 'true', { timeout: 30_000 });
  const banner = page.getByTestId('formbricks-consent-banner');
  if (process.env.NEXT_PUBLIC_FORMBRICKS_WORKSPACE_ID?.trim() || process.env.NEXT_PUBLIC_FORMBRICKS_ENVIRONMENT_ID?.trim() || await banner.isVisible()) {
    await expect(banner).toBeVisible();
    await Promise.all([page.waitForEvent('load'), banner.getByRole('button', { name: 'Nei takk', exact:true }).click()]);
    await expect(page.getByTestId('poll-journey-fixture')).toHaveAttribute('data-hydrated','true', { timeout: 30_000 });
    await expect(banner).toHaveCount(0);
    await expect.poll(()=>page.evaluate(()=>localStorage.getItem('fm-formbricks-feedback-consent'))).toBe('denied');
  }
}

test('mobile: learn, receive factual feedback, retry, simulate a vote and filter disclosed counties', async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'reduce'});
  const actualVotes:string[]=[];
  await page.route('**/api/polls**', route=>{
    if(route.request().method()!=='GET') actualVotes.push(route.request().method());
    return route.abort();
  });
  await page.goto(path);
  await declineOptionalFeedback(page);
  const nav=page.getByRole('navigation',{name:'Avstemningens deler'});
  await expect(nav).toHaveCount(1);
  await expect(nav.getByRole('link')).toHaveText(['Oversikt','Argumenter','Kunnskapstest','Stem']);
  await expect(page.getByText('Designutkast · syntetiske data')).toBeVisible();
  await expect(page.getByRole('heading',{name:'Argumenter for',exact:true})).toHaveCount(1);
  await expect(page.getByRole('heading',{name:'Argumenter mot',exact:true})).toHaveCount(1);
  await nav.getByRole('link',{name:'Stem',exact:true}).click();
  await expect(page).toHaveURL(/#avstemning-stemme-resultat$/);
  await expect(nav.getByRole('link',{name:'Stem',exact:true})).toHaveAttribute('aria-current','location');
  await expect(page.getByRole('button',{name:'Stem Ja',exact:true})).toBeDisabled();
  await expect(page.getByText('Fylkesfordelingen vises når du har stemt.')).toBeVisible();
  await expect(page.getByText('Oslo',{exact:true})).toHaveCount(0);
  await nav.getByRole('link',{name:'Kunnskapstest'}).click();
  await expect(page).toHaveURL(/#avstemning-kunnskap$/);
  const quiz=page.getByRole('region',{name:'Kunnskap før du stemmer'});
  await quiz.getByLabel('Biblioteket blir døgnåpent uten bemanning.').check();
  await quiz.getByRole('button',{name:'Sjekk svar'}).click();
  await expect(quiz.getByText('Ikke helt – les forklaringen')).toBeVisible();
  await expect(quiz.getByText(/Grunnlag: Fiktivt saksnotat/)).toBeVisible();
  await quiz.getByRole('button',{name:'Prøv igjen'}).click();
  for (const [option,button] of [
    ['Biblioteket får lengre bemannet åpningstid to kvelder i uken.','Neste spørsmål'],
    ['Elever og arbeidstakere som trenger tilgang etter skole eller jobb.','Neste spørsmål'],
    ['Det foreslås finansiert innenfor kulturbudsjettet, men konsekvensene av omprioritering er ikke beregnet.','Fullfør testen'],
  ]) {
    await quiz.getByLabel(option,{exact:true}).check();
    await quiz.getByRole('button',{name:'Sjekk svar'}).click();
    await expect(quiz.getByText('Riktig – les forklaringen')).toBeVisible();
    await quiz.getByRole('button',{name:button,exact:true}).click();
  }
  await expect(quiz.getByText('Alle tre spørsmål gjennomgått')).toBeVisible();
  await quiz.getByRole('link',{name:'Gå til stemme'}).click();
  await expect(page.getByRole('button',{name:'Stem Ja',exact:true})).toBeEnabled();
  await page.getByRole('button',{name:'Stem Ja',exact:true}).click();
  await expect(page.getByText('Simulert valg: Ja. Ingen reell stemme er registrert.')).toBeVisible();
  await expect(page.getByRole('heading',{name:'Oslo',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Akershus',exact:true})).toHaveCount(0);
  await page.getByLabel('Vis fylke',{exact:true}).selectOption('46');
  await expect(page.getByRole('heading',{name:'Vestland',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Oslo',exact:true})).toHaveCount(0);
  await expect(page.getByLabel('Vis fylke',{exact:true}).getByRole('option',{name:'Akershus'})).toHaveCount(0);
  expect(actualVotes).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
  await page.reload();
  await expect(page.getByRole('button',{name:'Stem Ja',exact:true})).toBeDisabled();
});

test('unavailable argument/quiz sections do not create dead tabs; closed polls show result only',async({page})=>{
  await page.setViewportSize({width:1280,height:900});
  await page.goto(path+'?scenario=legacy');
  await declineOptionalFeedback(page);
  const nav=page.getByRole('navigation',{name:'Avstemningens deler'});
  await expect(nav.getByRole('link')).toHaveText(['Oversikt','Stem']);
  await expect(page.getByRole('heading',{name:'Argumenter for og mot'})).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'Kunnskap før du stemmer'})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Stem Ja',exact:true})).toBeEnabled();
  await page.goto(path+'?scenario=missing');
  await expect(nav).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'Forstå saken'})).toHaveCount(0);
  await page.goto(path+'?scenario=closed');
  await expect(nav.getByRole('link')).toHaveText(['Oversikt','Argumenter','Resultat']);
  await expect(page.getByRole('button',{name:/Stem Ja/})).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'Oslo',exact:true})).toBeVisible();
});

test('desktop dark mode: one underline row, keyboard navigation and balanced cards',async({page})=>{
  await page.setViewportSize({width:1280,height:900});
  await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
  await page.goto(path);
  await declineOptionalFeedback(page);
  const nav=page.getByRole('navigation',{name:'Avstemningens deler'});
  const link=nav.getByRole('link',{name:'Argumenter',exact:true});
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#avstemning-argumenter$/);
  await expect(link).toHaveAttribute('aria-current','location');
  const forCard=page.getByRole('heading',{name:'Argumenter for',exact:true}).locator('..');
  const motCard=page.getByRole('heading',{name:'Argumenter mot',exact:true}).locator('..');
  const [a,b]=await Promise.all([forCard.boundingBox(),motCard.boundingBox()]);
  expect(a?.width).toBeCloseTo(b?.width??0,0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
});
