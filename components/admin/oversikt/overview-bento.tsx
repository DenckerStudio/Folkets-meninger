'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { Activity, AlertCircle, ArrowRight, BarChart3, CalendarDays, ClipboardCheck, Database, Inbox, Megaphone, Radar, ShieldAlert } from 'lucide-react';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { buttonVariants } from '@/components/ui/button';
import { adminHubRoutes, godkjenningHref } from '@/lib/admin/hub-routes';
import { formatCountWithCap, formatIntNb, formatSystemHealthUpdatedAt } from '@/lib/admin/system-health/format';
import type { AdminOversiktPayload, AdminOversiktPersonvern } from '@/lib/admin/oversikt/types';
import type { GodkjenningPendingBucket } from '@/lib/admin/oversikt/draft-projection';
import type { OverviewN8n, OverviewRybbit } from '@/lib/admin/oversikt/health-projection';
import { cn } from '@/lib/utils';

const HENVENDELSER = adminHubRoutes.innhold.henvendelser;
const PRIVACY = HENVENDELSER + '?fane=innspill';

function Count({value}:{value:number|null}) {
  return value===null ? <span className="text-sm font-medium text-muted-foreground">Utilgjengelig</span> : <span className="tabular-nums">{formatIntNb(value)}</span>;
}
function ActionLink({href,children,primary=false,testId}:{href:string;children:ReactNode;primary?:boolean;testId?:string}) {
  return <Link href={href} prefetch={false} className={cn(buttonVariants({variant:primary?'default':'outline',size:'sm'}),'min-h-11 gap-2 whitespace-normal text-left motion-reduce:transition-none')} data-testid={testId}>{children}<ArrowRight className="size-4 shrink-0" aria-hidden/></Link>;
}
function PanelHeading({id,title,description,icon,action}:{id:string;title:string;description?:string;icon:ReactNode;action?:ReactNode}) {
  return <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
    <div className="flex min-w-0 flex-1 items-start gap-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted/70 text-foreground">{icon}</span>
      <div className="min-w-0"><h2 id={id} className="font-semibold tracking-tight">{title}</h2>{description&&<p className="text-sm text-muted-foreground">{description}</p>}</div>
    </div>
    {action}
  </div>;
}
function bucketStatus(row:GodkjenningPendingBucket):string {
  switch(row.readStatus) {
    case 'unavailable': return 'Utilgjengelig';
    case 'partial': return 'Ufullstendig innlastet';
    case 'capped': return 'Innlastet · kildegrense nådd';
    case 'exact': return 'Bekreftet telling';
    case 'loaded': return 'Innlastet utvalg';
  }
}
function safeNextHref(href:string|null):string|null {
  if(!href||!/^\/(?:dashboard\/admin\/|e2e\/godkjenning-queue(?:\?|$))/.test(href)||/[\u0000-\u0020\u007f\\]/.test(href)) return null;
  return href;
}
function DraftQueue({drafts}:{drafts:AdminOversiktPayload['drafts']}) {
  const active=drafts.items.filter(row=>row.pendingCount!==null&&row.pendingCount>0).sort((a,b)=>(b.pendingCount??0)-(a.pendingCount??0));
  const incomplete=drafts.items.filter(row=>(row.pendingCount===null||row.pendingCount===0)&&['unavailable','partial','capped'].includes(row.readStatus));
  const zeroLoaded=drafts.items.filter(row=>row.pendingCount===0&&row.readStatus==='loaded');
  const exactZero=drafts.items.filter(row=>row.pendingCount===0&&row.readStatus==='exact');
  return <SurfaceCard padded={false} className="min-w-0 p-4 sm:p-5 xl:col-span-7" >
    <section aria-labelledby="admin-oversikt-utkast" className="space-y-4">
      <PanelHeading id="admin-oversikt-utkast" title="Utkastkø" icon={<ClipboardCheck className="size-5" aria-hidden/>} description="Til gjennomgang før publisering." action={<ActionLink href={godkjenningHref()} primary>Åpne utkastkøen</ActionLink>}/>
      {drafts.status==='unavailable' ? <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive" role="alert">Kunne ikke laste utkastkøen. Åpne køen for å sjekke manuelt.</div> : <>
        <div className="rounded-xl bg-muted/40 px-4 py-3">
          <p className="text-xs font-medium text-muted-foreground">Utkast i innlastet kø</p>
          <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums" data-testid="admin-oversikt-total-loaded"><Count value={drafts.totalLoaded}/></p>
          <p className="mt-1 text-xs text-muted-foreground">Avgrenset innlasting, ikke fullstendig telling.</p>
        </div>
        {drafts.status==='partial'&&<p className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs" role="status"><AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden/>En eller flere kilder er avgrenset, utilgjengelige eller kunne ikke bekreftes.</p>}
        {active.length===0 ? <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">Ingen utkast funnet i den innlastede delen. Full kø er ikke bekreftet.</p>:
          <ul className="divide-y divide-border" aria-label="Utkast som er innlastet">
            {active.map(row=>{
              const href=safeNextHref(row.nextHref);
              return <li key={row.bucketId} data-testid={`admin-oversikt-draft-${row.bucketId}`} className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0 flex-1"><h3 className="break-words text-sm font-semibold">{row.label}</h3><p className="text-xs text-muted-foreground">{bucketStatus(row)}</p></div>
                <span className="text-lg font-semibold tabular-nums"><Count value={row.pendingCount}/></span>
                {href&&<ActionLink href={href} testId={`admin-oversikt-apne-neste-${row.bucketId}`}>{row.openAction==='innboks'?'Åpne innboks':'Åpne neste'}</ActionLink>}
              </li>;
            })}
          </ul>}
        {incomplete.length>0&&<div className="space-y-1 rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground"><p className="font-medium text-foreground">Kategorier som ikke kunne bekreftes</p>{incomplete.map(row=><p key={row.bucketId}>{row.label}: {bucketStatus(row)}</p>)}</div>}
        {(zeroLoaded.length>0||exactZero.length>0)&&<details className="rounded-lg border border-border px-3 py-1">
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium focus-visible:outline-ring">{zeroLoaded.length+exactZero.length} øvrige kategorier</summary>
          <ul className="space-y-1 pb-3 text-xs text-muted-foreground">{zeroLoaded.map(row=><li key={row.bucketId}>{row.label}: ingen i innlastet utvalg (ikke bekreftet tom)</li>)}{exactZero.map(row=><li key={row.bucketId}>{row.label}: 0 bekreftet</li>)}</ul>
        </details>}
      </>}
    </section>
  </SurfaceCard>;
}
type Tone='neutral'|'warn'|'error'|'ok';
const tones:Record<Tone,string>={neutral:'bg-muted text-muted-foreground',warn:'bg-amber-500/10 text-amber-700 dark:text-amber-300',error:'bg-destructive/10 text-destructive',ok:'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'};
function HealthRow({name,description,value,tone='neutral'}:{name:string;description?:string;value:ReactNode;tone?:Tone}) {
  return <li className="flex min-w-0 flex-wrap items-start justify-between gap-2 py-3">
    <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{name}</p>{description&&<p className="text-xs text-muted-foreground">{description}</p>}</div>
    <span className={cn('max-w-full break-words rounded-lg px-2.5 py-1 text-xs font-medium',tones[tone])}>{value}</span>
  </li>;
}
function UptimeRow({uptime}:{uptime:AdminOversiktPayload['health']['uptime']}) {
  if(uptime.status==='not_configured') return <HealthRow name="Oppetid" description="Uptime Kuma" value="Ikke konfigurert"/>;
  if(uptime.status==='unavailable') return <HealthRow name="Oppetid" description="Uptime Kuma" tone="error" value="Utilgjengelig"/>;
  if(!uptime.statusPageLinked||uptime.total===0) return <HealthRow name="Oppetid" description="Uptime Kuma · ingen bekreftet monitorstatus" value="Ikke bekreftet"/>;
  const {total,up,down,other}=uptime;
  const value=<span data-testid="admin-oversikt-uptime-coverage">{up} av {total} monitorer oppe{down>0?` · ${down} nede`:''}{other>0?` · ${other} venter/vedlikehold/ukjent`:''}</span>;
  return <HealthRow name="Oppetid" description="Innlastede monitorer på konfigurert statusside" value={value} tone={down>0?'error':other>0?'warn':'neutral'}/>;
}
function n8nLabel(value:OverviewN8n):string {
  switch(value.status){
    case 'ready': return 'Feilede kjøringer siste 24 t';
    case 'not_configured': return 'Ikke konfigurert';
    case 'unavailable': return 'Utilgjengelig';
    case 'empty_scope': return 'Ingen verifiserte arbeidsflyter i utvalget';
    case 'incomplete_scope': return 'Kunne ikke verifisere hele utvalget';
  }
}
function Drift({health}:{health:AdminOversiktPayload['health']}) {
  const {n8n,glitchtip,localAi,uptime}=health;
  return <SurfaceCard padded={false} className="min-w-0 p-4 sm:p-5 xl:col-span-5">
    <section aria-labelledby="admin-oversikt-helse" data-testid="admin-oversikt-health-strip" className="space-y-3">
      <PanelHeading id="admin-oversikt-helse" title="Drift nå" icon={<Activity className="size-5" aria-hidden/>} description={`Hentet ${formatSystemHealthUpdatedAt(health.updatedAt)}`}/>
      <ul className="divide-y divide-border">
        <UptimeRow uptime={uptime}/>
        <HealthRow name="n8n" description="Verifisert FM-utvalg · siste 24 t"
          tone={n8n.status==='ready' ? n8n.failedLast24Hours>0||n8n.failedCountCapped?'warn':'neutral' : n8n.status==='unavailable'?'error':'neutral'}
          value={n8n.status==='ready'?(n8n.failedCountCapped&&n8n.failedLast24Hours===0?'Ufullstendig telling':`${formatCountWithCap(n8n.failedLast24Hours,n8n.failedCountCapped)} feil${n8n.failedCountCapped?' · ufullstendig':''}`):n8nLabel(n8n)}/>
        <HealthRow name="GlitchTip" description="Hele konfigurerte organisasjonen, ikke bare FM"
          tone={glitchtip.status==='ready'&&glitchtip.unresolvedIssues>0?'warn':glitchtip.status==='unavailable'?'error':'neutral'}
          value={glitchtip.status==='ready'?(glitchtip.unresolvedCountCapped&&glitchtip.unresolvedIssues===0?'Ufullstendig telling':`${formatCountWithCap(glitchtip.unresolvedIssues,glitchtip.unresolvedCountCapped)} uløste${glitchtip.unresolvedCountCapped?' · ufullstendig':''}`):glitchtip.status==='unavailable'?'Utilgjengelig':'Ikke konfigurert'}/>
        <HealthRow name="Lokal AI" description="Modelltilgjengelighet · ikke kvalitetstest"
          tone={localAi.status==='ready'&&!localAi.modelAvailable?'warn':localAi.status==='unavailable'?'error':'neutral'}
          value={localAi.status==='ready'?(localAi.modelAvailable?'Modell installert':'Modell mangler'):localAi.status==='unavailable'?'Utilgjengelig':'Ikke konfigurert'}/>
      </ul>
      <ActionLink href={adminHubRoutes.driftOgHelse}>Drift og helse</ActionLink>
    </section>
  </SurfaceCard>;
}
function PrivacyAlerts({data}:{data:AdminOversiktPersonvern}) {
  if(data.status==='ready'&&data.overdue===0&&data.approaching===0) return null;
  const unknown=data.status==='unavailable';
  const overdue=data.overdue??0;
  const approaching=data.approaching??0;
  return <section aria-labelledby="admin-overview-privacy-alert" data-testid={unknown?'admin-oversikt-personvern-unavailable':'admin-oversikt-personvern-warning'}
    className={cn('flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 sm:p-5',unknown||overdue>0?'border-destructive/40 bg-destructive/5':'border-amber-500/40 bg-amber-500/10')}
    role={unknown||overdue>0?'alert':'status'}>
    <div className="flex min-w-0 items-start gap-3"><ShieldAlert className="mt-0.5 size-5 shrink-0" aria-hidden/><div className="min-w-0"><h2 id="admin-overview-privacy-alert" className="font-semibold">Personvernfrister</h2>
      {unknown?<p className="text-sm">Kunne ikke kontrollere frister. Sjekk Henvendelser manuelt.</p>:<p className="text-sm">{overdue>0?`${data.overdue} utløpte frister. `:''}{approaching>0?`${data.approaching} innen 7 dager. `:''}{data.status==='partial'?'Ufullstendig innlasting, kontroller hele køen.':''}</p>}
    </div></div>
    <ActionLink href={PRIVACY}>Henvendelser</ActionLink>
  </section>;
}
function RybbitMetrics({data,label}:{data:OverviewRybbit;label:string}) {
  if(data.status!=='ready') return <div className="min-w-0 rounded-xl bg-muted/30 p-3"><h3 className="text-sm font-medium">{label}</h3><p className="mt-2 text-sm text-muted-foreground">{data.status==='unavailable'?'Utilgjengelig':'Ikke konfigurert'}</p></div>;
  return <div className="min-w-0 rounded-xl bg-muted/30 p-3"><h3 className="text-xs font-medium text-muted-foreground">{label}</h3><p className="mt-1 break-words text-[11px] text-muted-foreground"><time dateTime={data.dateRange.startDate}>{data.dateRange.startDate}</time> – <time dateTime={data.dateRange.endDate}>{data.dateRange.endDate}</time></p><p className="mt-1 text-2xl font-semibold tabular-nums">{formatIntNb(data.pageviews)}</p><p className="text-xs text-muted-foreground">Sidevisninger</p><dl className="mt-3 space-y-1 text-xs"><div className="flex justify-between gap-2"><dt>Besøk</dt><dd className="font-medium tabular-nums">{formatIntNb(data.sessions)}</dd></div><div className="flex justify-between gap-2"><dt>Brukere</dt><dd className="font-medium tabular-nums">{formatIntNb(data.users)}</dd></div></dl></div>;
}
function ActivityCard({rybbit,votes}:{rybbit:AdminOversiktPayload['rybbit'];votes:AdminOversiktPayload['votes']}) {
  return <SurfaceCard padded={false} className="min-w-0 p-4 sm:p-5 xl:col-span-6">
    <section aria-labelledby="admin-oversikt-aktivitet" data-testid="admin-oversikt-activity" className="space-y-4">
      <PanelHeading id="admin-oversikt-aktivitet" title="Aktivitet" description="Rybbit-kalenderdatoer (Oslo) og registrerte stemmer." icon={<BarChart3 className="size-5" aria-hidden/>}/>
      <div className="grid grid-cols-2 gap-2"><RybbitMetrics data={rybbit.last24Hours} label="Kort periode"/><RybbitMetrics data={rybbit.last7Days} label="Lengre periode"/></div>
      <div className="grid grid-cols-2 gap-3 border-t border-border pt-3 text-sm">
        <div><p className="text-xs text-muted-foreground">Nye stemmer · 24 t</p><p className="mt-1 text-lg font-semibold"><Count value={votes.last24Hours}/></p></div>
        <div><p className="text-xs text-muted-foreground">Nye stemmer · 7 d</p><p className="mt-1 text-lg font-semibold"><Count value={votes.last7Days}/></p></div>
      </div>
      <ActionLink href={adminHubRoutes.statistikk}>Mer statistikk</ActionLink>
    </section>
  </SurfaceCard>;
}
function Messages({data}:{data:AdminOversiktPersonvern}) {
  return <SurfaceCard padded={false} className="min-w-0 p-4 sm:p-5 xl:col-span-3">
    <section aria-labelledby="admin-oversikt-henvendelser" className="space-y-3">
      <PanelHeading id="admin-oversikt-henvendelser" title="Henvendelser" icon={<Inbox className="size-5" aria-hidden/>}/>
      <p className="text-sm text-muted-foreground">{data.status==='ready'&&data.overdue===0&&data.approaching===0?'Ingen registrerte personvernfrister de neste 7 dagene.':data.status==='unavailable'?'Friststatus ikke tilgjengelig.':'Se personvernfrister og innspill i innboksen.'}</p>
      <ActionLink href={HENVENDELSER}>Åpne innboksen</ActionLink>
    </section>
  </SurfaceCard>;
}
const quickLinks=[
  {label:'Publiseringsstudio',href:adminHubRoutes.innhold.publiseringsstudio,icon:Megaphone},
  {label:'Redaksjonell kalender',href:adminHubRoutes.kalender,icon:CalendarDays},
  {label:'Research',href:adminHubRoutes.data.research,icon:Radar},
  {label:'Datakilder og indeks',href:adminHubRoutes.data.datakilderIndeks,icon:Database},
];
function QuickActions(){
  return <SurfaceCard padded={false} className="min-w-0 p-4 sm:p-5 xl:col-span-3">
    <section aria-labelledby="admin-oversikt-snarveier" className="space-y-2"><h2 id="admin-oversikt-snarveier" className="font-semibold">Snarveier</h2>
      <ul className="divide-y divide-border">{quickLinks.map(({label,href,icon:Icon})=><li key={href}><Link href={href} prefetch={false} className="flex min-h-11 min-w-0 items-center gap-2 rounded-lg text-sm font-medium hover:bg-muted focus-visible:outline-ring"><Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden/><span className="min-w-0 flex-1 break-words">{label}</span><ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden/></Link></li>)}</ul>
    </section>
  </SurfaceCard>;
}

export function OverviewBento({data}:{data:AdminOversiktPayload}) {
  return <div className="space-y-4" data-testid="admin-overview-bento">
    <PrivacyAlerts data={data.personvern}/>
    <div className="grid min-w-0 gap-4 xl:grid-cols-12">
      <DraftQueue drafts={data.drafts}/>
      <Drift health={data.health}/>
      <ActivityCard rybbit={data.rybbit} votes={data.votes}/>
      <Messages data={data.personvern}/>
      <QuickActions/>
    </div>
  </div>;
}
