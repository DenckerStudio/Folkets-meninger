import { test, expect } from '@playwright/test';

test.describe('Admin – formelle forslag til kildevurdering',()=>{
  for(const width of [390,1440]) {
    test(`viser avgrensede, syntetiske forslag uten skrivehandlinger ved ${width}px`,async({page})=>{
      const writes:string[]=[];
      page.on('request',request=>{
        if(new URL(request.url()).pathname.startsWith('/api/') && !['GET','HEAD'].includes(request.method()))
          writes.push(request.method()+' '+new URL(request.url()).pathname);
      });
      await page.setViewportSize({width,height:844});
      await page.goto('/e2e/admin-proposal-item-review');
      await expect(page.getByRole('heading',{name:'Formelle forslag i saken'})).toBeVisible();
      await expect(page.getByText('2 identifiserte forslagsavsnitt')).toBeVisible();
      await expect(page.locator('blockquote')).toHaveCount(2);
      await expect(page.getByText('Ingenting genereres eller publiseres fra denne visningen.')).toBeVisible();
      await expect(page.getByRole('link',{name:'Åpne originaldokumentet'})).toHaveAttribute('href','https://example.invalid/syntetisk-kilde');
      await expect(page.getByRole('button',{name:/Godkjenn|Publiser|Opprett utkast/})).toHaveCount(0);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth+1)).toBe(true);
      expect(writes).toEqual([]);
    });
  }
  test('holdt kilde vises uten forslag eller kunstig resultat',async({page})=>{
    await page.goto('/e2e/admin-proposal-item-review?hold=1');
    await expect(page.getByText('Holdes tilbake',{exact:true})).toBeVisible();
    await expect(page.getByText('Dokumentets forslagsstruktur kunne ikke avgrenses sikkert.')).toBeVisible();
    await expect(page.locator('blockquote')).toHaveCount(0);
  });
  test('produksjonsinngangen krever admininnlogging',async({request})=>{
    const response=await request.get('/dashboard/admin/innhold/sak-avstemninger/kilde/123456',{maxRedirects:0});
    expect([302,303,307,308]).toContain(response.status());
    expect(response.headers().location).toMatch(/auth\/login|login\?|dashboard\/saker/);
  });
});
