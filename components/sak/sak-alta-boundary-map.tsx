'use client';

import { useId, useState } from 'react';
import { MapPin, Minus, Plus } from 'lucide-react';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { Button } from '@/components/ui/button';
import { ALTA_CASE, ALTA_ZOOM_LEVELS, NORWAY_SOURCE, NORWAY_VIEW_BOX, type AltaOverviewMap } from '@/lib/sak/geography/alta-map-display';

export function AltaMapGraphic({ map, overview, level, id }: { map: AltaOverviewMap; overview: boolean; level: number; id: string }) {
  const { x, y } = map.marker;
  return (
    <svg role="img" aria-labelledby={id + '-map-title ' + id + '-map-desc'}
      viewBox={overview ? NORWAY_VIEW_BOX : map.detailViewBoxes[level] ?? map.detailViewBoxes[0]}
      className="block h-auto w-full max-h-[440px]">
      <title id={id + '-map-title'}>{overview ? 'Fastlands-Norge med Alta kommune markert' : 'Kart over Alta kommunes administrative grense'}</title>
      <desc id={id + '-map-desc'}>{overview ? 'Kartverkets generaliserte landomriss, med Alta kommune uthevet i nord. Markøren viser et punkt inne i kommunen, ikke byen Alta. Omfatter fastlandet og kystøyer, ikke Svalbard eller Jan Mayen.' : 'Kun kommunens administrative område er tegnet, uten veier, bydeler eller steder.'}</desc>
      {overview ? <path d={map.mainlandPath} fill="currentColor" fillOpacity=".24" stroke="currentColor" strokeWidth=".75" vectorEffect="non-scaling-stroke" fillRule="evenodd" className="text-muted-foreground" /> : null}
      <path d={map.altaPath} fill="currentColor" fillOpacity={overview ? '.85' : '.24'} stroke="currentColor" strokeWidth={overview ? 1.5 : 1.75} vectorEffect="non-scaling-stroke" fillRule="evenodd" className="text-brand" />
      {overview ? <g aria-hidden="true" className="text-brand">
        <circle cx={x} cy={y} r="7" fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <circle cx={x} cy={y} r="3" fill="currentColor" />
        <path d={`M${x-8} ${y}H${x-19}`} stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        <text x={x-23} y={y+4} textAnchor="end" fontSize="16" fontWeight="700" fill="currentColor" className="stroke-background [stroke-width:3px] [paint-order:stroke]">Alta</text>
      </g> : null}
    </svg>
  );
}

/** Exact reviewed public area + mainland context only; no tiles, location, analytics or new network requests. */
export function SakAltaBoundaryMap({ map }: { map: AltaOverviewMap }) {
  const id = useId();
  const [overview, setOverview] = useState(true);
  const [level, setLevel] = useState(0);
  return (
    <section aria-labelledby={id + '-heading'} data-fm-rybbit-block="" className="rr-block">
      <SurfaceCard className="space-y-4 p-4 sm:p-6">
        <header className="space-y-2">
          <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground"><MapPin className="size-4" aria-hidden /> Geografisk kontekst</p>
          <h2 id={id + '-heading'} className="text-xl font-semibold tracking-tight">Hvor ligger Alta?</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">Saken fra 2022 handler om Altas fylkestilhørighet. Kartet viser dagens administrative kommunegrense fra Kartverket, ikke grensen i 2022 eller utfallet av saken.</p>
        </header>
        <div className="rounded-xl border border-border bg-muted/30 p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium">{overview ? 'Fastlands-Norge' : 'Alta kommune'}</span>
            <span className="inline-flex items-center gap-2 text-xs text-muted-foreground"><span className="size-2.5 shrink-0 rounded-sm bg-brand" aria-hidden /> Alta kommune</span>
          </div>
          <AltaMapGraphic map={map} overview={overview} level={level} id={id} />
          <p className="text-xs text-muted-foreground">{overview ? 'Fastlandet og kystøyene. Svalbard og Jan Mayen er ikke vist.' : 'Detalj av den administrative kommunegrensen, inkludert eventuelle sjøområder.'}</p>
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3" role="group" aria-label="Kartvisning">
            <Button variant={overview ? 'default' : 'outline'} type="button" aria-pressed={overview} className="min-h-11 motion-reduce:transition-none" onClick={() => { setOverview(true); setLevel(0); }}>Hele Fastlands-Norge</Button>
            <Button variant={overview ? 'outline' : 'default'} type="button" aria-pressed={!overview} className="min-h-11 motion-reduce:transition-none" onClick={() => { setOverview(false); setLevel(0); }}>Vis Alta kommune</Button>
          </div>
          {!overview ? <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Kartforstørrelse">
            <Button variant="outline" type="button" aria-label="Zoom ut" className="min-h-11 min-w-11 motion-reduce:transition-none" disabled={level === 0} onClick={() => setLevel(v => Math.max(0, v - 1))}><Minus aria-hidden /></Button>
            <Button variant="outline" type="button" aria-label="Zoom inn" className="min-h-11 min-w-11 motion-reduce:transition-none" disabled={level === ALTA_ZOOM_LEVELS.length - 1} onClick={() => setLevel(v => Math.min(ALTA_ZOOM_LEVELS.length - 1, v + 1))}><Plus aria-hidden /></Button>
            <Button variant="outline" type="button" className="min-h-11 motion-reduce:transition-none" onClick={() => setLevel(0)}>Hel kommune</Button>
          </div> : null}
          <p aria-live="polite" className="text-xs text-muted-foreground">{overview ? 'Viser plasseringen i Fastlands-Norge' : `Viser Alta kommune – forstørrelse ${ALTA_ZOOM_LEVELS[level] * 100} %`}</p>
        </div>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-muted-foreground">Kommune</dt><dd className="font-medium">Alta (5601)</dd></div>
          <div><dt className="text-muted-foreground">Grense hentet</dt><dd className="font-medium">{ALTA_CASE.retrieved}</dd></div>
        </dl>
        <p className="text-xs leading-relaxed text-muted-foreground">Oversikten bruker Kartverkets generaliserte N5000-landomriss (26. desember 2026), kun til orientering. Kommunegrensen kan omfatte sjøområder. Kartet har ingen målestokk; ingen lokaliseringsdata eller kartfliser hentes.</p>
        <div className="flex flex-wrap gap-x-4 text-xs">
          <a href={ALTA_CASE.source} className="inline-flex min-h-11 items-center text-brand underline underline-offset-4">Stortinget – saken</a>
          <a href={ALTA_CASE.boundaryUrl} className="inline-flex min-h-11 items-center text-brand underline underline-offset-4">© Kartverket – kommunegrense</a>
          <a href={NORWAY_SOURCE} className="inline-flex min-h-11 items-center text-brand underline underline-offset-4">© Kartverket – N5000</a>
          <a href={ALTA_CASE.licenseUrl} className="inline-flex min-h-11 items-center text-brand underline underline-offset-4">CC BY 4.0</a>
        </div>
      </SurfaceCard>
    </section>
  );
}
