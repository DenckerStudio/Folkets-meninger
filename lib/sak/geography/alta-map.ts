import type { SakListItem, StortingetSakDetail } from '@/lib/stortinget';
import snapshot from './alta-5601-20270102.json';

import { ALTA_CASE, type AltaOverviewMap } from './alta-map-display';
import norwaySnapshot from './norway-mainland-n5000-20261226.json';

type Coordinate = readonly [number, number];
type Ring = readonly Coordinate[];
type Polygon = readonly Ring[];

export function reviewedAltaCase(input: {
  requestedId: string; displayedId: string; officialId: unknown; officialTitle: unknown;
  numericStatus: unknown; finished: unknown;
}, now = Date.now()): boolean {
  return Number.isFinite(now) && now >= Date.parse('2027-01-02T00:00:00Z') && now < ALTA_CASE.reviewUntil &&
    input.requestedId === ALTA_CASE.id && input.displayedId === ALTA_CASE.id &&
    String(input.officialId) === ALTA_CASE.id &&
    typeof input.officialTitle === 'string' &&
    input.officialTitle.normalize('NFC').replace(/\s+/g, ' ').trim() === ALTA_CASE.title &&
    input.numericStatus === 1 && input.finished === true;
}

function validPosition(value: unknown): value is Coordinate {
  // EPSG:4258 longitude, latitude per Kartverket's JSON response. Narrow sanity bounds for Alta only.
  return Array.isArray(value) && value.length === 2 &&
    value.every(v => typeof v === 'number' && Number.isFinite(v)) &&
    value[0] >= 21 && value[0] <= 25 && value[1] >= 69 && value[1] <= 71;
}
function parsePolygons(raw: unknown, positionCheck = validPosition, maxPolygons = 32): Polygon[] | null {
  if (!Array.isArray(raw) || !raw.length || raw.length > maxPolygons) return null;
  let total = 0;
  for (const polygon of raw) {
    if (!Array.isArray(polygon) || !polygon.length || polygon.length > 64) return null;
    for (const ring of polygon) {
      if (!Array.isArray(ring) || ring.length < 4 || (total += ring.length) > 10000 || !ring.every(positionCheck)) return null;
      if (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1]) return null;
      if (new Set(ring.slice(0, -1).map(p => p.join(','))).size < 3) return null;
      const area = ring.slice(0,-1).reduce((sum, p, i) => sum + (p[0]*ring[i+1][1] - ring[i+1][0]*p[1]), 0);
      if (!Number.isFinite(area) || Math.abs(area) < 1e-10) return null;
    }
  }
  return raw as Polygon[];
}

function parseAltaBoundary(raw: unknown): Polygon[] | null {
  if (raw == null || typeof raw !== 'object') return null;
  const record = raw as { kommunenavn?: unknown; kommunenummer?: unknown; omrade?: { type?: unknown; crs?: { type?: unknown; properties?: { name?: unknown } }; coordinates?: unknown } };
  const geometry = record.omrade;
  if (record.kommunenavn !== 'Alta' || record.kommunenummer !== '5601' ||
      geometry?.type !== 'MultiPolygon' || geometry.crs?.type !== 'name' ||
      geometry.crs.properties?.name !== 'EPSG:4258') return null;
  return parsePolygons(geometry.coordinates);
}

function isNorwayPosition(value: unknown): value is Coordinate {
  return Array.isArray(value) && value.length === 2 &&
    value.every(v => typeof v === 'number' && Number.isFinite(v)) &&
    value[0] >= 4 && value[0] <= 32 && value[1] >= 57 && value[1] <= 72;
}
function parseNorwayBoundary(raw: unknown): Polygon[] | null {
  if (raw == null || typeof raw !== 'object') return null;
  const value = raw as { source?: unknown; crs?: unknown; axisOrder?: unknown; geometry?: { type?: unknown; coordinates?: unknown } };
  if (value.source !== 'N5000-20261226-Arealdekke' || value.crs !== 'EPSG:4258' ||
      value.axisOrder !== 'longitude-latitude' || value.geometry?.type !== 'MultiPolygon') return null;
  const polygons = parsePolygons(value.geometry.coordinates, isNorwayPosition, 200);
  if (!polygons || polygons.length !== 139) return null;
  const points = polygons.flatMap(p => p.flatMap(r => [...r]));
  if (points.length !== 9750 ||
      Math.min(...points.map(p => p[0])) > 5 || Math.max(...points.map(p => p[0])) < 31 ||
      Math.min(...points.map(p => p[1])) > 58.1 || Math.max(...points.map(p => p[1])) < 71) return null;
  return polygons;
}

/** Spherical Lambert conformal conic display projection applied identically to both ETRS89 sources.
 * Not a datum conversion or measurement CRS. Regional standard parallels 59° and 70°.
 */
function projectNorway(point: Coordinate): Coordinate {
  const rad = Math.PI / 180;
  const phi1 = 59 * rad, phi2 = 70 * rad;
  const tan = (phi: number) => Math.tan(Math.PI / 4 + phi / 2);
  const n = Math.log(Math.cos(phi1) / Math.cos(phi2)) / Math.log(tan(phi2) / tan(phi1));
  const F = Math.cos(phi1) * Math.pow(tan(phi1), n) / n;
  const rho = F / Math.pow(tan(point[1] * rad), n);
  const rho0 = F / Math.pow(tan(65 * rad), n);
  const theta = n * (point[0] - 15) * rad;
  return [rho * Math.sin(theta), rho0 - rho * Math.cos(theta)];
}

/** Midpoint of widest filled interval crossing the reviewed polygon at its central latitude.
 * Crossings include holes via even-odd parity; marker is a point inside the area, not a town location.
 */
function interiorMarker(polygon: Polygon): Coordinate | null {
  const shell = polygon[0];
  const y = (Math.min(...shell.map(p => p[1])) + Math.max(...shell.map(p => p[1]))) / 2;
  const xs: number[] = [];
  for (const ring of polygon) {
    for (let i = 0; i < ring.length - 1; i++) {
      const a = ring[i], b = ring[i+1];
      if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y-a[1])*(b[0]-a[0])/(b[1]-a[1]));
    }
  }
  if (!xs.length || xs.length % 2) return null;
  xs.sort((a,b)=>a-b);
  let width=0, midpoint=0;
  for(let i=0;i<xs.length;i+=2) {
    if(xs[i+1]-xs[i]>width) { width=xs[i+1]-xs[i]; midpoint=(xs[i+1]+xs[i])/2; }
  }
  return width>0 ? [midpoint,y] : null;
}

export function projectAltaOverview(rawAlta: unknown, rawNorway: unknown): AltaOverviewMap | null {
  const alta=parseAltaBoundary(rawAlta), norway=parseNorwayBoundary(rawNorway);
  if(!alta || !norway || alta.length!==1) return null;
  const marker=interiorMarker(alta[0]);
  if(!marker) return null;
  const flat=(polys:Polygon[])=>polys.flatMap(p=>p.flatMap(r=>r.map(projectNorway)));
  const bounds=(points:Coordinate[])=>({
    minX:Math.min(...points.map(p=>p[0])),maxX:Math.max(...points.map(p=>p[0])),
    minY:Math.min(...points.map(p=>p[1])),maxY:Math.max(...points.map(p=>p[1])),
  });
  // Include independently sourced full municipal area even its administrative water area.
  const nation=bounds([...flat(norway),...flat(alta)]);
  const dx=nation.maxX-nation.minX,dy=nation.maxY-nation.minY;
  if(!(dx>0&&dy>0)) return null;
  const scale=Math.min(332/dx,384/dy);
  const cx=(nation.minX+nation.maxX)/2,cy=(nation.minY+nation.maxY)/2;
  const screen=(p:Coordinate):Coordinate=>[200+(p[0]-cx)*scale,220-(p[1]-cy)*scale];
  const coord=(p:Coordinate)=>screen(projectNorway(p)).map(v=>v.toFixed(4)).join(' ');
  const path=(polys:Polygon[])=>polys.map(p=>p.map(r=>'M'+r.slice(0,-1).map(coord).join('L')+'Z').join('')).join('');
  const detail=bounds(flat(alta).map(screen));
  const width=Math.max((detail.maxX-detail.minX)*1.18,(detail.maxY-detail.minY)*1.18*400/440);
  if(!(width>0)) return null;
  const centerX=(detail.minX+detail.maxX)/2,centerY=(detail.minY+detail.maxY)/2;
  const view=(zoom:number)=>{
    const w=width/zoom,h=w*440/400;
    return [centerX-w/2,centerY-h/2,w,h].map(v=>v.toFixed(4)).join(' ');
  };
  const [x,y]=screen(projectNorway(marker));
  return {mainlandPath:path(norway),altaPath:path(alta),marker:{x,y},detailViewBoxes:[view(1),view(1.5),view(2)]};
}
export function getReviewedAltaOverview() { return projectAltaOverview(snapshot,norwaySnapshot); }

/** Page-bundle entry point: uses the raw official long title, never presentation/short title or AI copy. */
export function resolveReviewedAltaOverview(
  requestedId: string,
  sak: Pick<SakListItem, 'id'>,
  detail: Pick<StortingetSakDetail, 'id' | 'tittel' | 'status' | 'ferdigbehandlet'>,
  now = Date.now(),
): AltaOverviewMap | null {
  return reviewedAltaCase({
    requestedId, displayedId: sak.id,
    officialId: detail.id, officialTitle: detail.tittel,
    numericStatus: detail.status, finished: detail.ferdigbehandlet,
  }, now) ? getReviewedAltaOverview() : null;
}
