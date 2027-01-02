import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { htmlToPlainText } from '@/lib/html-document';
import {
  parsePublicationPageScope,
  scopeStortingetPublicationHtml,
  scopeStortingetPublicationForCaseIngest,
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

const refs0930Excerpt = `
<div class='strtngt_sakreferat'>
  <ul class='strtngt_liste type_fri'>
    <li class='strtngt_pkt'><p class='strtngt_a'>9. (538) Endringer i regnskapsloven mv. (forenkling) (Prop. 106 L (2025–2026))</p><p class='strtngt_a'>Enst.: Sendes finanskomiteen.</p></li>
    <li class='strtngt_pkt'><p class='strtngt_a'>13. (542) Endringer i verdipapirhandelloven (europeiske grønne obligasjoner) og samtykke til godkjenning av EØS-komiteens beslutning nr. 243/2025 om innlemmelse i EØS-avtalen av forordning (EU) 2023/2631 (Prop. 105 LS (2025–2026))</p><p class='strtngt_a'>Enst.: Sendes finanskomiteen.</p></li>
    <li class='strtngt_pkt'><p class='strtngt_a'>18. (547) Datatilsynets og Personvernnemndas årsrapportar for 2025 (Meld. St. 13 (2025–2026))</p><p class='strtngt_a'>Enst.: Sendes justiskomiteen.</p></li>
    <li class='strtngt_pkt'><p class='strtngt_a'>19. (548) Endringer i utlendingsloven (familiegjenforening med barn m.m.) (Prop. 108 L (2025–2026))</p><p class='strtngt_a'>Enst.: Sendes kommunal- og forvaltningskomiteen.</p></li>
  </ul>
</div>
`;

{
  const referatUrl =
    '//www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Referater/Stortinget/2025-2026/refs-202526-09-30/referatsaker/';

  const scoped370 = scopeStortingetPublicationHtml(refs0930Excerpt, {
    sourceUrl: referatUrl,
    issueId: '200370',
    detail: {
      id: 200370,
      henvisning: 'Prop. 108 L (2025–2026), Innst. 64 L (2026-2027), Lovvedtak 3 (2026-2027)',
      korttittel: 'Endringer i utlendingsloven (familiegjenforening med barn m.m.)',
    },
  });
  assert.ok(scoped370);
  const plain370 = htmlToPlainText(scoped370);
  assert.match(plain370, /Prop\. 108 L/);
  assert.match(plain370, /familiegjenforening/);
  assert.doesNotMatch(plain370, /verdipapirhandel/);

  const scoped372 = scopeStortingetPublicationHtml(refs0930Excerpt, {
    sourceUrl: referatUrl,
    issueId: '200372',
    detail: {
      id: 200372,
      henvisning: 'Prop. 105 LS (2025–2026), Innst. 77 L (2026-2027), Lovvedtak 7 (2026-2027)',
    },
  });
  assert.ok(scoped372);
  const plain372 = htmlToPlainText(scoped372);
  assert.match(plain372, /Prop\. 105 LS/);
  assert.match(plain372, /grønne obligasjoner/);
  assert.doesNotMatch(plain372, /utlendingsloven/);

  const scoped389 = scopeStortingetPublicationHtml(refs0930Excerpt, {
    sourceUrl: referatUrl,
    issueId: '200389',
    detail: {
      id: 200389,
      henvisning: 'Meld. St. 13 (2025–2026), Innst. 41 S (2026-2027)',
    },
  });
  assert.ok(scoped389);
  assert.match(htmlToPlainText(scoped389), /Meld\. St\. 13/);

  const wrongSak = scopeStortingetPublicationHtml(refs0930Excerpt, {
    sourceUrl: referatUrl,
    issueId: '200373',
    detail: {
      id: 200373,
      henvisning: 'Prop. 106 L (2025–2026), Innst. 47 L (2026-2027), Lovvedtak 5 (2026-2027)',
    },
  });
  assert.ok(wrongSak);
  assert.doesNotMatch(htmlToPlainText(wrongSak), /108 L/);
  assert.doesNotMatch(htmlToPlainText(wrongSak), /utlendingsloven/);

  assert.equal(
    scopeStortingetPublicationHtml(refs0930Excerpt, {
      sourceUrl: referatUrl,
      issueId: '999999',
      detail: { id: 999999, henvisning: 'Prop. 999 L (2025–2026)' },
    }),
    null,
  );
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

// FM-14: a legacy complete transcript can contain chapters linked to multiple
// cases. New ingest must never substitute an entire meeting for scoped evidence.
{
  const prefix = 'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Referater/Stortinget/2025-2026/refs-202526-04-09/';
  const exportId = 'refs-202526-04-09';
  const html = `<html><body>
    <div class="strtngt_sak" data-strtngt-sak-sakid="200081" data-strtngt-sakskartnr="1"><p>Fiktiv tidligere behandling.</p></div>
    <div class="strtngt_sak" data-strtngt-sak-sakid="200081" data-strtngt-sakskartnr="2"><p>Fiktiv andre behandling.</p></div>
    <div class="strtngt_sak" data-strtngt-sak-sakid="200082" data-strtngt-sakskartnr="3"><p>Annen fiktiv sak.</p></div>
    <div class="strtngt_voteringer" data-strtngt-sakskartnr="2" data-strtngt-debattdato="2026-04-09"><p>Uidentifisert votering.</p></div>
    <div class="strtngt_voteringer" data-strtngt-sakskartnr="2" data-strtngt-debattdato="2026-04-09" data-strtngt-sakid="200081"><p>Riktig fiktiv votering.</p></div>
  </body></html>`;
  const args = { issueId: '200081', documentType: '10', exportId };
  const scoped = scopeStortingetPublicationForCaseIngest(html, {...args, sourceUrl:prefix+'2'});
  assert.ok(scoped);
  assert.match(htmlToPlainText(scoped), /andre behandling/);
  assert.doesNotMatch(htmlToPlainText(scoped), /tidligere behandling|Annen fiktiv/);
  assert.equal(scopeStortingetPublicationForCaseIngest(html, {...args,sourceUrl:prefix+'3'}),null);
  assert.equal(scopeStortingetPublicationForCaseIngest(html, {...args,sourceUrl:prefix}),null);
  assert.equal(scopeStortingetPublicationForCaseIngest(html, {...args,sourceUrl:null}),null);
  assert.equal(scopeStortingetPublicationForCaseIngest(html, {...args,sourceUrl:'https://example.test/'+exportId+'/2'}),null);
  assert.equal(scopeStortingetPublicationForCaseIngest(html, {...args,sourceUrl:prefix.replace(exportId,'refs-202526-04-10')+'2'}),null);
  assert.equal(scopeStortingetPublicationForCaseIngest(html, {...args,sourceUrl:'not a url'}),null);
  const same = '<div class="strtngt_sak" data-strtngt-sak-sakid="200081" data-strtngt-sakskartnr="2"><p>Duplikat.</p></div>';
  assert.equal(scopeStortingetPublicationForCaseIngest(html.replace('</body>',same+'</body>'), {...args,sourceUrl:prefix+'2'}),null);
  const vote = scopeStortingetPublicationForCaseIngest(html, {...args,sourceUrl:prefix+'voteringer#090426-2'});
  assert.ok(vote);
  assert.match(htmlToPlainText(vote), /Riktig fiktiv votering/);
  assert.doesNotMatch(htmlToPlainText(vote),/Uidentifisert votering/);
  assert.equal(scopeStortingetPublicationForCaseIngest(html,{...args,issueId:'200083',sourceUrl:prefix+'voteringer#090426-2'}),null);
  const duplicateVote = '<div class="strtngt_voteringer" data-strtngt-sakid="200081" data-strtngt-sakskartnr="2" data-strtngt-debattdato="2026-04-09"><p>Duplikat.</p></div>';
  assert.equal(scopeStortingetPublicationForCaseIngest(html.replace('</body>',duplicateVote+'</body>'),{...args,sourceUrl:prefix+'voteringer#090426-2'}),null);
  // Non-transcript full-document references retain existing behaviour.
  assert.equal(scopeStortingetPublicationForCaseIngest('proposal body',{issueId:'200081',sourceUrl:null,documentType:'2',exportId:'dok8-202526-001s'}),'proposal body');
}


// Exact reference, including session, is mandatory for reception lists.
{
  const url = 'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Referater/Stortinget/2025-2026/refs-202526-04-09/referatsaker/';
  const list = `<div class='strtngt_sakreferat'><li class='strtngt_pkt'>Fiktiv annen sak (Prop. 106 L (2025–2026))</li></div>`;
  const args = {sourceUrl:url,issueId:'200081',documentType:'10',exportId:'refs-202526-04-09'};
  assert.equal(scopeStortingetPublicationForCaseIngest(list,{...args,detail:{id:200081,henvisning:'Prop. 10 L (2025-2026)'}}),null);
  assert.equal(scopeStortingetPublicationForCaseIngest(list,{...args,detail:{id:200081,henvisning:'Prop. 106 L (2024-2025)'}}),null);
  assert.equal(scopeStortingetPublicationForCaseIngest(list,{...args,detail:{id:200081,henvisning:'Prop. 106 L'}}),null);
  assert.equal(scopeStortingetPublicationForCaseIngest(list,{...args,detail:{id:200081,henvisning:'Prop. 10 L (2025-2026)',innstillingstekst:'Nevner Prop. 106 L (2025-2026) i bakgrunnen.'}}),null);
  assert.ok(scopeStortingetPublicationForCaseIngest(list,{...args,detail:{id:200081,henvisning:'Prop. 106 L (2025-2026)'}}));
}

console.log('stortinget-publication-scope.test.ts: ok');
