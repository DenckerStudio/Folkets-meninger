import assert from 'node:assert/strict';
import {
  checklistHasBlockingFails,
  runNewsletterPreflightChecklist,
} from '@/lib/admin/publishing-studio/newsletter-checklist';
import { PUBLIC_APP_URL } from '@/lib/routes';

const ok = runNewsletterPreflightChecklist({
  subject: 'Dette snakkes det om i Stortinget',
  preheader: 'Ukesammendrag fra Folkets Meninger',
  introText: 'Her er sakene vi følger denne uken.',
  items: [
    {
      id: '1',
      kind: 'sak',
      title: 'Forslag om endring',
      url: `${PUBLIC_APP_URL}/dashboard/sak/100`,
      teaser: 'Avstemning på torsdag 12. desember 2026',
    },
  ],
});

assert.equal(checklistHasBlockingFails(ok), false);
assert.ok(ok.some((item) => item.id === 'language' && item.severity === 'pass'));

const broken = runNewsletterPreflightChecklist({
  subject: 'Hi',
  preheader: '',
  introText: 'See broken-link: not-a-url',
  items: [],
});
assert.equal(checklistHasBlockingFails(broken), true);

console.log('lib/admin/publishing-studio/newsletter-checklist.test.ts: ok');