import assert from 'node:assert/strict';
import { buildSakNavigationLinks } from './sak-page-navigation';

const path = '/dashboard/sak/200608';
const links = buildSakNavigationLinks({ sakPath: path, sprak: 'nn', hasStemmekart: true, hasArguments: true });
assert.deepEqual(links.map(x => x.label), ['Oversikt','Stemmekart','Argumenter','Dokumenter','Stortinget','Diskusjon','Konsekvens']);
assert.equal(links[0].href, path+'?sprak=nn#saksbrief-sammendrag');
assert.equal(links[1].href, '#saksbrief-stemmekart');
assert.equal(links[3].href, path+'?fane=dokumenter&sprak=nn#saksbrief-dokumenter');
assert.equal(links[5].href, path+'?fane=diskusjon&sprak=nn#saksbrief-dokumenter');
assert.equal(new Set(links.map(x => x.id)).size, links.length);
const withoutArguments = buildSakNavigationLinks({ sakPath: path, hasStemmekart: false, hasArguments: false });
assert.deepEqual(withoutArguments.map(x => x.label), ['Oversikt','Dokumenter','Stortinget','Diskusjon','Konsekvens']);
assert.equal(withoutArguments.find(x => x.id==='dokumenter')?.href, path+'?fane=dokumenter#saksbrief-dokumenter');
console.log('sak-page-navigation.test.ts: ok');
