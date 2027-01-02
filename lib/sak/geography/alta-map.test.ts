import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import snapshot from './alta-5601-20270102.json';
import { reviewedAltaCase, getReviewedAltaOverview, projectAltaOverview, resolveReviewedAltaOverview } from './alta-map';
import norway from './norway-mainland-n5000-20261226.json';
import official from './alta-case-86699-official-fixture.json';
import { mapDetailToListItem } from '@/lib/stortinget';
import { ALTA_CASE, NORWAY_VIEW_BOX } from './alta-map-display';

test('only exact reviewed closed historical Storting case and valid review interval qualify', () => {
  const input = { requestedId: '86699', displayedId: '86699', officialId: official.id, officialTitle: official.tittel, numericStatus: official.status, finished: official.ferdigbehandlet };
  assert.equal(ALTA_CASE.title, official.tittel);
  assert.notEqual(official.tittel, official.korttittel);
  const now = Date.parse('2027-01-02T12:00:00Z');
  assert.equal(reviewedAltaCase(input, now), true);
  for (const change of [{ requestedId: '86698' }, { displayedId: '86698' }, { officialId: 86698 }, { officialTitle: 'Alta' }, { officialTitle: official.korttittel }, { officialTitle: official.tittel + ' endret' }, { numericStatus: 2 }, { finished: false }]) {
    assert.equal(reviewedAltaCase({ ...input, ...change }, now), false);
  }
  assert.equal(reviewedAltaCase(input, ALTA_CASE.reviewUntil), false);
  assert.equal(reviewedAltaCase(input, NaN), false);
});

test('official snapshot exact digest, known size, all points retained', () => {
  const bytes = readFileSync(new URL('./alta-5601-20270102.json', import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), '586306e927622635c4c3e08e74bf47d5c14776bdf82cd71c1544de22de465d63');
  const result = getReviewedAltaOverview();
  assert.ok(result);
  assert.equal(snapshot.omrade.coordinates[0][0].length, 992);
  assert.equal((result.altaPath.match(/L/g) ?? []).length, 990);
  assert.equal((result.altaPath.match(/Z/g) ?? []).length, 1);
  assert.doesNotMatch(result.altaPath, /NaN|Infinity/);
});

test('bad source identity, CRS, coordinate order, nonfinite, unclosed and degenerate geometry fail closed', () => {
  const modified = (coordinates: unknown) => ({ ...snapshot, omrade: { ...snapshot.omrade, coordinates } });
  assert.equal(projectAltaOverview({ ...snapshot, kommunenummer: '5403' }, norway), null);
  assert.equal(projectAltaOverview({ ...snapshot, omrade: { ...snapshot.omrade, crs: { type:'name', properties:{name:'EPSG:4326'} } } }, norway), null);
  for (const invalid of [[], [[[[70,23],[71,23],[71,24],[70,23]]]], [[[[23,70],[24,70],[24,NaN],[23,70]]]], [[[[23,70],[24,70],[24,70.1],[23.5,70]]]], [[[[23,70],[23.5,70],[24,70],[23,70]]]]]) {
    assert.equal(projectAltaOverview(modified(invalid),norway), null);
  }
});

test('interior rings retained, multiple municipality polygons outside exact review fail closed', () => {
  const geometry = { ...snapshot, omrade: { ...snapshot.omrade, coordinates: [
    [[[23,70],[24,70],[24,70.5],[23,70.5],[23,70]], [[23.2,70.2],[23.3,70.2],[23.3,70.3],[23.2,70.2]]],
  ] } };
  const result = projectAltaOverview(geometry,norway);
  assert.ok(result);
  assert.equal((result.altaPath.match(/M/g) ?? []).length, 2);
  assert.equal((result.altaPath.match(/Z/g) ?? []).length, 2);
  assert.equal(projectAltaOverview({...geometry,omrade:{...geometry.omrade,coordinates:[...geometry.omrade.coordinates,...geometry.omrade.coordinates]}},norway),null);
});
test('actual page explicitly guards reviewed data before rendering', () => {
  const source = readFileSync(new URL('../../../app/dashboard/sak/[id]/page.tsx', import.meta.url), 'utf8');
  assert.match(source, /const altaMap = resolveReviewedAltaOverview\(resolvedParams.id, sak, detailedContent\);/);
  assert.match(source, /\{altaMap \? <SakAltaBoundaryMap map=\{altaMap\} \/> : null\}/);
});

test('complete official mainland fixture has exact checksum, full bounds and all islands retained in view', () => {
  const bytes = readFileSync(new URL('./norway-mainland-n5000-20261226.json', import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), '45a533264e2b4a8abb3fa1ed558f899e0487cb7626b8cdb7eb3079a15b471a25');
  const map = getReviewedAltaOverview();
  assert.ok(map);
  assert.equal(NORWAY_VIEW_BOX, '0 0 400 440');
  assert.equal((map.mainlandPath.match(/Z/g) ?? []).length, 139);
  assert.equal((map.mainlandPath.match(/L/g) ?? []).length, 9750-139*2);
  assert.equal((map.altaPath.match(/L/g) ?? []).length, 990);
  assert.ok(map.mainlandPath.length < 200000);
  assert.doesNotMatch(map.mainlandPath+map.altaPath, /NaN|Infinity/);
  const positions = (path:string) => [...path.matchAll(/([0-9.]+) ([0-9.]+)/g)].map(m=>[Number(m[1]),Number(m[2])]);
  const land=positions(map.mainlandPath);
  const alta=positions(map.altaPath);
  assert.ok([...land,...alta].every(([x,y])=>x>=33&&x<=367&&y>=27&&y<=413));
  // Full north/south extent, visible marker in northern portion and within exact projected area.
  assert.ok(Math.min(...land.map(p=>p[1]))<35 && Math.max(...land.map(p=>p[1]))>405);
  assert.ok(map.marker.y<100);
  let inside=false;
  for(let i=0,j=alta.length-1;i<alta.length;j=i++) {
    const [xi,yi]=alta[i],[xj,yj]=alta[j];
    if((yi>map.marker.y)!==(yj>map.marker.y) && map.marker.x<(xj-xi)*(map.marker.y-yi)/(yj-yi)+xi) inside=!inside;
  }
  assert.equal(inside,true);
  const [x,y,w,h]=map.detailViewBoxes[0].split(' ').map(Number);
  assert.ok(alta.every(p=>p[0]>=x&&p[0]<=x+w&&p[1]>=y&&p[1]<=y+h));
  assert.ok(w<400&&h<440&&w>0&&h>0);
  assert.ok(Number(map.detailViewBoxes[2].split(' ')[2])<w);
});
test('missing, truncated, wrong CRS or invalid national area fails closed', () => {
  assert.equal(projectAltaOverview(snapshot,null),null);
  assert.equal(projectAltaOverview(snapshot,{...norway,crs:'EPSG:4326'}),null);
  assert.equal(projectAltaOverview(snapshot,{...norway,geometry:{...norway.geometry,coordinates:norway.geometry.coordinates.slice(0,1)}}),null);
  assert.equal(projectAltaOverview(snapshot,{...norway,axisOrder:'latitude-longitude'}),null);
});

test('actual official detail fixture passes the page-bundle entry point, short or conflicting sources do not', () => {
  // Independent minimal source projection of the real official JSON (2 Jan 2027).
  const detail = official;
  const sak = mapDetailToListItem(detail);
  const now = Date.parse('2027-01-02T12:00:00Z');
  assert.equal(sak.id, '86699');
  assert.equal(sak.status, 'closed');
  assert.equal(sak.stortingetNumericStatus, 1);
  assert.ok(resolveReviewedAltaOverview('86699', sak, detail, now));
  assert.equal(resolveReviewedAltaOverview('86699', sak, { ...detail, tittel: detail.korttittel }, now), null);
  assert.equal(resolveReviewedAltaOverview('86699', sak, { ...detail, tittel: undefined }, now), null);
  assert.equal(resolveReviewedAltaOverview('86699', sak, { ...detail, id: 86698 }, now), null);
  assert.equal(resolveReviewedAltaOverview('86698', sak, detail, now), null);
  assert.equal(resolveReviewedAltaOverview('86699', { id: '86698' }, detail, now), null);
  assert.equal(resolveReviewedAltaOverview('86699', sak, { ...detail, status: 2 }, now), null);
  assert.equal(resolveReviewedAltaOverview('86699', sak, { ...detail, ferdigbehandlet: false }, now), null);
  assert.equal(resolveReviewedAltaOverview('86699', sak, detail, ALTA_CASE.reviewUntil), null);
});
