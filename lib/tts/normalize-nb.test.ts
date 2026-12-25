import assert from 'node:assert/strict';
import { normalizeNbForTts } from '@/lib/tts/normalize-nb';

function norm(input: string): string {
  return normalizeNbForTts(input);
}

// Partier og genitiv
assert.equal(norm('FrP og SV stemte nei.'), 'Fremskrittspartiet og Sosialistisk Venstreparti stemte nei.');
assert.equal(norm('FRP sier ja.'), 'Fremskrittspartiet sier ja.');
assert.equal(norm('FrPs leder'), 'Fremskrittspartiets leder');
assert.equal(norm('FRPs forslag'), 'Fremskrittspartiets forslag');
assert.equal(norm('SVs representant'), 'Sosialistisk Venstrepartis representant');
assert.equal(norm('MDG og MDGs'), 'Miljøpartiet De Grønne og Miljøpartiet De Grønnes');
assert.equal(norm('KrF og KrFs'), 'Kristelig Folkeparti og Kristelig Folkepartis');
assert.equal(norm('Ap og Aps'), 'Arbeiderpartiet og Arbeiderpartiets');
assert.equal(norm('AP-leder'), 'Arbeiderpartiet-leder');
assert.equal(norm('Sp og Sps'), 'Senterpartiet og Senterpartiets');
assert.equal(norm('SP i regjering'), 'Senterpartiet i regjering');
assert.equal(norm('INP presenterer'), 'Industri- og Næringspartiet presenterer');

// Parentes-partier
assert.equal(norm('Ola Nordmann (H) møtte'), 'Ola Nordmann (Høyre) møtte');
assert.equal(norm('Kari (V) og Per (R)'), 'Kari (Venstre) og Per (Rødt)');

// Falske positiver — vanlige ord skal ikke ødelegges
assert.equal(norm('apekatt og sport'), 'apekatt og sport');
assert.equal(norm('svare på hvor'), 'svare på hvor');
assert.equal(norm('kapital og api'), 'kapital og api');

// Institusjoner
assert.match(norm('EØS og EU i FN'), /e ø ess og e u i eff enn/);
assert.equal(norm('SSB, NRK, FHI, NVE, PST'), 'ess ess be, enn err kå, eff hå i, enn ve e, pe ess te');
assert.equal(norm('NHO, LO og KS'), 'enn hå o, ell o og kå ess');
assert.equal(norm('UD, KI og AI'), 'u de, kå i og a i');
assert.equal(norm('TV og IT'), 'te ve og i te');
assert.equal(norm('NAV og NATO'), 'Nav og Nato');

// Stortinget og lovtekst
assert.equal(norm('St.meld. 12'), 'stortingsmelding 12');
assert.equal(norm('Meld. St. 3'), 'stortingsmelding 3');
assert.equal(norm('Prop. 49 L'), 'proposisjon 49 L');
assert.equal(norm('Innst. 5'), 'innstilling 5');
assert.equal(norm('Dok. 8 fra'), 'dokument 8 fra');
assert.equal(norm('§ 2 og §§ 3–4'), 'paragraf 2 og paragrafene 3 – 4');
assert.equal(norm('5 mrd. og 10 mill.'), '5 milliarder og 10 millioner');
assert.equal(norm('500 kr og kr 200'), '500 kroner og 200 kroner');
assert.equal(norm('NOK 1 000'), 'kroner 1 000');
assert.equal(norm('økning på 3 %'), 'økning på 3 prosent');

// Vanlige forkortelser
assert.equal(norm('f.eks. bl.a. dvs. osv.'), 'for eksempel blant annet det vil si og så videre');
assert.equal(norm('ca. jf. pga. evt.'), 'cirka jamfør på grunn av eventuelt');
assert.equal(norm('inkl. ekskl. nr. 4 kl. 18'), 'inkludert ekskludert nummer 4 klokka 18');
assert.equal(norm('jf. mv.'), 'jamfør med videre');

// URL og markdown
assert.equal(norm('Les mer på https://example.com/path nå'), 'Les mer på nå');
assert.equal(norm('[Lenke](https://x.no) om **FrP**'), 'Lenke om Fremskrittspartiet');

// Tom / blank
assert.equal(norm('   '), '');

console.log('lib/tts/normalize-nb.test.ts: ok');