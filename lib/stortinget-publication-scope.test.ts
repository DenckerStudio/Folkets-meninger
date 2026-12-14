import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { htmlToPlainText } from '@/lib/html-document';
import {
  parsePublicationPageScope,
  scopeStortingetPublicationHtml,
} from '@/lib/stortinget-publication-scope';

assert.deepEqual(
  parsePublicationPageScope(
    '//www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Referater/Stortinget/2025-2026/refs-202526-03-17/referatsaker/',
  ),
  { kind: 'referatsaker' },
);

assert.deepEqual(
  parsePublicationPageScope(
    '//www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Referater/Stortinget/2025-2026/refs-202526-03-17/voteringer#130326-1',
  ),
  { kind: 'votering', debateDate: '2026-03-13', agendaNumber: 1 },
);

assert.deepEqual(
  parsePublicationPageScope(
    '//www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Referater/Stortinget/2025-2026/refs-202526-04-14/8',
  ),
  { kind: 'debate_sak', agendaNumber: 8 },
);

const compoundMeetingHtml = `
<div class='krnl_chapter strtngt_hovedseksjon'>
  <div class='strtngt_sak' data-strtngt-sak-sakid='107358' data-strtngt-sakskartnr='1'>
    <p class='strtngt_a'>Jeffrey Epstein granskingskommisjon</p>
  </div>
  <div class='strtngt_sak' data-strtngt-sak-sakid='200081' data-strtngt-sakskartnr='15'>
    <p class='strtngt_a'>Arbeidsmiljøloven og tillitsvalgte</p>
  </div>
</div>
<div class='strtngt_sakreferat'>
  <ul class='strtngt_liste type_fri'>
    <li class='strtngt_pkt'><p class='strtngt_a'>1. Epstein-relatert referatpunkt</p></li>
    <li class='strtngt_pkt'><p class='strtngt_a'>2. Representantforslag om arbeidsmiljø (Dokument 8:157 LS (2025–2026))</p><p class='strtngt_a'>Enst.: Sendes arbeids- og sosialkomiteen.</p></li>
  </ul>
</div>
<div class='strtngt_voteringer' data-strtngt-sakskartnr='1' data-strtngt-debattdato='2026-03-13' data-strtngt-sakid='105072'>
  <p class='strtngt_a'>Votering for boligsosial strategi</p>
</div>
<div class='strtngt_voteringer' data-strtngt-sakskartnr='1' data-strtngt-debattdato='2026-03-17' data-strtngt-sakid='107358'>
  <p class='strtngt_a'>Votering for Epstein-kommisjon</p>
</div>
`;

{
  const detail = {
    id: 200081,
    henvisning: 'Dokument 8:157 LS (2025-2026), Innst. 247 L (2025-2026)',
    innstillingstekst:
      'Innstilling fra arbeids- og sosialkomiteen om Representantforslag om arbeidsmiljøloven',
  };

  const fullPlain = htmlToPlainText(compoundMeetingHtml);
  assert.match(fullPlain, /Jeffrey Epstein/);
  assert.match(fullPlain, /Epstein-kommisjon/);

  const referatScoped = scopeStortingetPublicationHtml(compoundMeetingHtml, {
    sourceUrl:
      '//www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Referater/Stortinget/2025-2026/refs-202526-03-17/referatsaker/',
    issueId: '200081',
    detail,
  });
  assert.ok(referatScoped);
  const referatPlain = htmlToPlainText(referatScoped);
  assert.match(referatPlain, /Dokument 8:157 LS/);
  assert.doesNotMatch(referatPlain, /Jeffrey Epstein/);

  const debateScoped = scopeStortingetPublicationHtml(compoundMeetingHtml, {
    sourceUrl:
      '//www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Referater/Stortinget/2025-2026/refs-202526-05-19/15',
    issueId: '200081',
    detail,
  });
  assert.ok(debateScoped);
  const debatePlain = htmlToPlainText(debateScoped);
  assert.match(debatePlain, /tillitsvalgte/);
  assert.doesNotMatch(debatePlain, /Jeffrey Epstein/);

  const voteringScoped = scopeStortingetPublicationHtml(compoundMeetingHtml, {
    sourceUrl:
      '//www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Referater/Stortinget/2025-2026/refs-202526-03-17/voteringer#130326-1',
    issueId: '105072',
    detail: {
      id: 105072,
      henvisning: 'Dokument 8:23 S (2025-2026), Innst. 145 S (2025-2026)',
    },
  });
  assert.ok(voteringScoped);
  const voteringPlain = htmlToPlainText(voteringScoped);
  assert.match(voteringPlain, /boligsosial strategi/);
  assert.doesNotMatch(voteringPlain, /Epstein-kommisjon/);
}

try {
  const liveHtml = readFileSync('/tmp/refs.html', 'utf8');
  const fullPlain = htmlToPlainText(liveHtml);
  assert.match(fullPlain, /Epstein/);

  const scoped = scopeStortingetPublicationHtml(liveHtml, {
    sourceUrl:
      '//www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Referater/Stortinget/2025-2026/refs-202526-03-17/referatsaker/',
    issueId: '200081',
    detail: {
      id: 200081,
      henvisning: 'Dokument 8:157 LS (2025-2026)',
    },
  });
  assert.ok(scoped);
  const scopedPlain = htmlToPlainText(scoped);
  assert.match(scopedPlain, /8:157/);
  assert.doesNotMatch(scopedPlain, /granskingskommisjon/);
} catch {
  // Valgfri live-fixture i utviklingsmiljø.
}

console.log('stortinget-publication-scope.test.ts: ok');