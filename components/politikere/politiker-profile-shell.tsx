'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useId } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  ExternalLink,
  FileStack,
  Info,
  Landmark,
  MapPin,
  ShieldCheck,
  Tags,
} from 'lucide-react';
import { ProxiedImage } from '@/components/ui/proxied-image';
import { cn } from '@/lib/utils';
import { routes } from '@/lib/routes';
import { getPersonbildeUrl } from '@/lib/stortinget-utils';
import type { PolitikerOversikt } from '@/lib/stortinget';
import type { PolitikerProfileData, PolitikerSakItem, PolitikerSporsmalItem } from '@/lib/politiker-profile-data';
import { POLITIKER_TABS, isPolitikerTabId, type PolitikerTabId } from '@/components/politikere/politiker-tabs';
import { PartyLogo } from '@/components/politikere/party-logo';
import { SAK_CATEGORY_BADGE_CLASS } from '@/lib/sak-status';
import { getSakKindLabel, type SakKind } from '@/lib/stortinget-sak-presentation';
import { BackButton } from '@/components/dashboard/back-button';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { EmptyState } from '@/components/dashboard/empty-state';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { getPolitikerRolleInfo } from '@/lib/politiker-roller';
import { getPartyLogoSrc } from '@/lib/party-logos';
type PolitikerProfileShellProps = {
  rep: PolitikerOversikt;
  profile: PolitikerProfileData;
  stemmerContent: ReactNode;
  mediaContent: ReactNode;
  partyPromisesSection?: ReactNode;
};

const LEGACY_TAB_MAP: Record<string, PolitikerTabId> = {
  forslag: 'saker',
  saksordfoerer: 'saker',
  temaer: 'saker',
  svar: 'sporsmal',
};

function resolveTab(tabParam: string | null): PolitikerTabId {
  if (isPolitikerTabId(tabParam)) return tabParam;
  if (tabParam && LEGACY_TAB_MAP[tabParam]) return LEGACY_TAB_MAP[tabParam];
  return 'oversikt';
}

function SakList({ saker, emptyMessage }: { saker: PolitikerSakItem[]; emptyMessage: string }) {
  if (saker.length === 0) {
    return <EmptyState compact title="Ingen saker her" description={emptyMessage} />;
  }

  return (
    <div className="space-y-3">
      {saker.map((sak) => (
        <Link
          key={`${sak.role}-${sak.id}`}
          href={routes.sak(sak.id)}
          className="block rounded-2xl border border-border bg-card p-4 transition-all hover:border-brand/40 hover:shadow-sm"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-semibold text-foreground line-clamp-2">{sak.title}</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {sak.category ? (
                  <span className={cn('text-xs font-medium px-2 py-0.5 rounded-full', SAK_CATEGORY_BADGE_CLASS)}>
                    {sak.category}
                  </span>
                ) : null}
                {sak.sakKind === 'lovforslag' || sak.sakKind === 'representantforslag' ? (
                  <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-muted text-foreground">
                    {getSakKindLabel(sak.sakKind as SakKind)}
                  </span>
                ) : null}
                <span className="text-xs text-muted-foreground capitalize">{sak.status === 'open' ? 'Åpen' : 'Avsluttet'}</span>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-muted-foreground shrink-0 mt-1" />
          </div>
        </Link>
      ))}
    </div>
  );
}

function SporsmalListCompact({ items, emptyMessage }: { items: PolitikerSporsmalItem[]; emptyMessage: string }) {
  if (items.length === 0) {
    return <p className="py-4 text-sm text-muted-foreground">{emptyMessage}</p>;
  }

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <Link
          key={`${item.type}-${item.id}`}
          href={routes.sporsmalDetail(item.id)}
          className="block rounded-xl border border-border bg-muted/40 p-4 transition-colors hover:border-brand/30 hover:bg-card"
        >
          <div className="line-clamp-2 text-sm font-medium text-foreground">{item.title}</div>
          <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
            <span>{item.typeLabel}</span>
            {item.date ? <span>· {item.date}</span> : null}
            {item.counterparty ? <span>· {item.counterparty}</span> : null}
          </div>
          {item.emner.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {item.emner.slice(0, 3).map((emne) => (
                <span
                  key={emne}
                  className="rounded-full border border-border bg-card px-2 py-0.5 text-xs text-muted-foreground"
                >
                  {emne}
                </span>
              ))}
            </div>
          ) : null}
        </Link>
      ))}
    </div>
  );
}

function SporsmalFullCard({ item }: { item: PolitikerSporsmalItem }) {
  return (
    <SurfaceCard className="space-y-4 p-4 sm:p-5" padded={false}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-foreground">{item.title}</h3>
          <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
            <span>{item.typeLabel}</span>
            {item.date ? <span>· {item.date}</span> : null}
            {item.counterparty ? <span>· {item.counterparty}</span> : null}
          </div>
        </div>
        <Link
          href={routes.sporsmalDetail(item.id)}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-foreground hover:border-brand/40 hover:text-brand"
        >
          Åpne spørsmål
          <ExternalLink className="h-4 w-4" aria-hidden />
        </Link>
      </div>
      {item.emner.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {item.emner.map((emne) => (
            <span
              key={emne}
              className="rounded-full border border-border bg-muted/40 px-2.5 py-0.5 text-xs text-muted-foreground"
            >
              {emne}
            </span>
          ))}
        </div>
      ) : null}
      <div className="space-y-2">
        <p className="text-sm font-medium text-foreground">Spørsmål</p>
        <p className="text-sm leading-relaxed text-foreground whitespace-pre-wrap">{item.questionText}</p>
        {item.begrunnelse ? (
          <>
            <p className="text-sm font-medium text-foreground">Begrunnelse</p>
            <p className="text-sm leading-relaxed text-muted-foreground whitespace-pre-wrap">{item.begrunnelse}</p>
          </>
        ) : null}
      </div>
      {item.answerText ? (
        <div className="rounded-xl border border-border bg-muted/30 p-4">
          <p className="text-sm font-medium text-foreground">Svar</p>
          <p className="mt-2 text-sm leading-relaxed text-foreground whitespace-pre-wrap">{item.answerText}</p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Svaret er ikke publisert ennå.</p>
      )}
    </SurfaceCard>
  );
}

function OverviewPanel({
  rep,
  profile,
  profileHref,
  partyPromisesSection,
}: {
  rep: PolitikerOversikt;
  profile: PolitikerProfileData;
  profileHref: string;
  partyPromisesSection?: ReactNode;
}) {
  const totalSaker = profile.broughtUpSaker.length + profile.saksordfoererSaker.length;
  const topTopics = profile.topicStats.slice(0, 5);
  const rolleInfo = getPolitikerRolleInfo(rep.tittel, rep.erRegjeringsmedlem);

  const sporsmalCount = profile.sporsmalFra.length + profile.sporsmalTil.length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <SurfaceCard className="p-4" padded={false}>
          <div className="text-2xl font-bold text-foreground">{profile.broughtUpSaker.length}</div>
          <div className="mt-1 text-xs leading-snug text-muted-foreground sm:text-sm">Representantforslag</div>
        </SurfaceCard>
        <SurfaceCard className="p-4" padded={false}>
          <div className="text-2xl font-bold text-foreground">{profile.saksordfoererSaker.length}</div>
          <div className="mt-1 text-sm text-muted-foreground">Som saksordfører</div>
        </SurfaceCard>
        <SurfaceCard className="p-4" padded={false}>
          <div className="text-2xl font-bold text-foreground">{sporsmalCount}</div>
          <div className="mt-1 text-sm text-muted-foreground">Spørsmål i sesjonen</div>
        </SurfaceCard>
        <SurfaceCard className="p-4" padded={false}>
          <div className="text-2xl font-bold text-foreground">{totalSaker}</div>
          <div className="mt-1 text-sm text-muted-foreground">Saker totalt</div>
        </SurfaceCard>
      </div>

      <SurfaceCard className="border-brand/20 bg-brand/5 p-4 sm:p-5" padded={false}>
        <h2 className="flex items-center gap-2 font-semibold text-brand">
          <Info className="h-4 w-4" />
          Om rollen: {rolleInfo.title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-foreground">{rolleInfo.description}</p>
      </SurfaceCard>

      {partyPromisesSection}

      <SurfaceCard className="flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap" padded={false}>
        <Link
          href={`${profileHref}?tab=stemmer`}
          className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-border px-4 text-sm font-medium text-foreground hover:border-brand/40 hover:text-brand"
        >
          Se stemmer
        </Link>
        <Link
          href={routes.sporsmal}
          className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-border px-4 text-sm font-medium text-foreground hover:border-brand/40 hover:text-brand"
        >
          Alle spørsmål
        </Link>
        <Link
          href={`${profileHref}?tab=saker`}
          className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-border px-4 text-sm font-medium text-foreground hover:border-brand/40 hover:text-brand"
        >
          Saker og forslag
        </Link>
      </SurfaceCard>

      {rep.erRegjeringsmedlem ? (
        <SurfaceCard className="border-warning/30 bg-warning/10 p-5 dark:bg-warning/5" padded={false}>
          <h2 className="flex items-center gap-2 font-semibold text-foreground">
            <Landmark className="h-4 w-4 text-brand" />
            I regjeringen nå
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {rep.fornavn} {rep.etternavn} sitter i regjeringen som {rep.tittel?.toLowerCase() ?? 'statsråd'}
            {rep.departement ? ` (${rep.departement})` : ''}. Lovforslag fra regjeringen vises ikke som personlige
            representantforslag, men spørsmål til {rep.tittel?.toLowerCase() ?? 'vedkommende'} listes under spørsmål.
          </p>
        </SurfaceCard>
      ) : null}

      {totalSaker === 0 && !rep.erRegjeringsmedlem ? (
        <div className="rounded-2xl border border-border bg-muted/40 p-5 text-sm text-muted-foreground">
          Vi fant ingen registrerte representantforslag eller saksordførerroller for denne perioden i Stortingets åpne data.
        </div>
      ) : null}

      {topTopics.length > 0 ? (
        <div className="rounded-2xl border border-border bg-card p-4 sm:p-6">
          <h2 className="mb-4 flex items-center gap-2 font-semibold text-foreground">
            <Tags className="h-4 w-4 text-brand" />
            Mest involverte temaer
          </h2>
          <div className="space-y-3">
            {topTopics.map((topic) => (
              <div key={topic.name} className="flex items-center justify-between gap-3">
                <span className="text-sm text-foreground truncate">{topic.name}</span>
                <span className="text-sm font-semibold text-foreground whitespace-nowrap">{topic.count} saker</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {profile.broughtUpSaker.length > 0 ? (
        <div className="rounded-2xl border border-border bg-card p-4 sm:p-6">
          <h2 className="mb-4 font-semibold text-foreground">Nylige forslag</h2>
          <SakList saker={profile.broughtUpSaker.slice(0, 5)} emptyMessage="" />
        </div>
      ) : null}

      {(profile.sporsmalFra.length > 0 || profile.sporsmalTil.length > 0) && (
        <div className="space-y-6 rounded-2xl border border-border bg-card p-4 sm:p-6">
          <h2 className="font-semibold text-foreground">Spørsmål i inneværende stortingssesjon</h2>
          {profile.sporsmalFra.length > 0 ? (
            <div>
              <h3 className="text-sm font-medium text-foreground mb-3">Stilt av politikeren</h3>
              <SporsmalListCompact items={profile.sporsmalFra.slice(0, 3)} emptyMessage="" />
            </div>
          ) : null}
          {profile.sporsmalTil.length > 0 ? (
            <div>
              <h3 className="text-sm font-medium text-foreground mb-3">Stilt til politikeren</h3>
              <SporsmalListCompact items={profile.sporsmalTil.slice(0, 3)} emptyMessage="" />
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

export default function PolitikerProfileShell({
  rep,
  profile,
  stemmerContent,
  mediaContent,
  partyPromisesSection,
}: PolitikerProfileShellProps) {
  const searchParams = useSearchParams();
  const tablistId = useId();
  const activeTab = resolveTab(searchParams.get('tab'));
  const roleLabel = rep.tittel || 'Stortingsrepresentant';
  const locationLabel = rep.departement || rep.fylke.navn;
  const rolleInfo = getPolitikerRolleInfo(rep.tittel, rep.erRegjeringsmedlem);
  const profileHref = routes.politiker(String(rep.id));

  return (
    <DashboardPage className="mx-auto max-w-5xl">
      <BackButton fallbackHref={routes.politikere} />

      <SurfaceCard className="p-4 shadow-sm sm:p-8" padded={false}>
        <div className="flex flex-col items-start gap-6 sm:flex-row">
          <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-border">
            <ProxiedImage
              src={getPersonbildeUrl(rep.id, 'stort', true)}
              alt={`${rep.fornavn} ${rep.etternavn}`}
              fill
              className="object-cover"
              sizes="96px"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold break-words text-foreground sm:text-3xl">
                {rep.fornavn} {rep.etternavn}
              </h1>
              {profile.isPlatformVerified ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/40 px-2.5 py-1 text-xs font-semibold text-foreground">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Verifisert på Folkets Meninger
                </span>
              ) : null}
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-muted-foreground">
              {rep.erRegjeringsmedlem ? <Landmark className="h-4 w-4 text-brand" /> : null}
              {roleLabel}
            </p>
            <div className="mt-2 flex flex-wrap gap-4 text-sm text-muted-foreground">
              {getPartyLogoSrc(rep.parti.navn) ? (
                <Link
                  href={routes.parti(rep.parti.navn)}
                  className="inline-flex items-center gap-1.5 font-medium text-foreground hover:text-brand"
                >
                  <PartyLogo partyName={rep.parti.navn} className="h-5 w-5" />
                  {rep.parti.navn}
                </Link>
              ) : (
                <span className="inline-flex items-center gap-1.5">{rep.parti.navn}</span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4" />
                {locationLabel}
              </span>
            </div>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground">{rolleInfo.description}</p>
          </div>
        </div>
      </SurfaceCard>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">
        <nav
          id={tablistId}
          className="-mx-4 flex w-full max-w-[100vw] gap-1 overflow-x-auto overscroll-x-contain px-4 pb-1 lg:mx-0 lg:max-w-none lg:flex-col lg:gap-0 lg:space-y-1 lg:overflow-visible lg:px-0 lg:pb-0"
          aria-label="Politikerseksjoner"
          role="tablist"
        >
          {POLITIKER_TABS.map((tab) => {
            const active = activeTab === tab.id;
            const Icon = tab.icon;
            const panelId = `${tablistId}-panel-${tab.id}`;
            return (
              <Link
                key={tab.id}
                href={`${profileHref}?tab=${tab.id}`}
                scroll={false}
                id={`${tablistId}-${tab.id}`}
                role="tab"
                aria-selected={active}
                aria-controls={panelId}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex w-max max-w-[88vw] shrink-0 items-start gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 lg:w-full lg:max-w-none',
                  active
                    ? 'border-brand/20 bg-brand/10 text-brand'
                    : 'border-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground',
                )}
              >
                <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', active ? 'text-brand' : 'text-muted-foreground')} />
                <span className="min-w-0">
                  <span className="block font-medium">{tab.label}</span>
                  <span className="hidden text-xs text-muted-foreground lg:line-clamp-2 lg:block">{tab.description}</span>
                </span>
              </Link>
            );
          })}
        </nav>

        <div className="min-w-0">
          {activeTab === 'oversikt' ? (
            <div
              role="tabpanel"
              id={`${tablistId}-panel-oversikt`}
              aria-labelledby={`${tablistId}-oversikt`}
              className="min-w-0"
            >
              <OverviewPanel
                rep={rep}
                profile={profile}
                profileHref={profileHref}
                partyPromisesSection={partyPromisesSection}
              />
            </div>
          ) : null}

          {activeTab === 'stemmer' && stemmerContent ? (
            <div
              role="tabpanel"
              id={`${tablistId}-panel-stemmer`}
              aria-labelledby={`${tablistId}-stemmer`}
              className="min-w-0"
            >
              {stemmerContent}
            </div>
          ) : null}

          {activeTab === 'sporsmal' ? (
            <section
              role="tabpanel"
              id={`${tablistId}-panel-sporsmal`}
              aria-labelledby={`${tablistId}-sporsmal`}
              className="space-y-6"
            >
              <SurfaceCard className="p-4 sm:p-6" padded={false}>
                <h2 className="text-xl font-bold text-foreground">Spørsmål & svar fra Stortinget</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Fulltekst for inneværende stortingssesjon. Du kan også se alle spørsmål under{' '}
                  <Link href={routes.sporsmal} className="font-medium text-brand hover:underline">
                    Spørsmål
                  </Link>
                  .
                </p>
              </SurfaceCard>

              {profile.sporsmalFra.length === 0 && profile.sporsmalTil.length === 0 ? (
                <EmptyState
                  compact
                  title="Ingen spørsmål å vise"
                  description="Vi fant ingen registrerte spørsmål for denne politikeren i sesjonen."
                />
              ) : (
                <div className="space-y-8">
                  {profile.sporsmalFra.length > 0 ? (
                    <div className="space-y-4">
                      <h3 className="text-sm font-semibold text-foreground">Stilt av politikeren</h3>
                      {profile.sporsmalFra.map((item) => (
                        <SporsmalFullCard key={`fra-${item.type}-${item.id}`} item={item} />
                      ))}
                    </div>
                  ) : null}
                  {profile.sporsmalTil.length > 0 ? (
                    <div className="space-y-4">
                      <h3 className="text-sm font-semibold text-foreground">Stilt til politikeren</h3>
                      {profile.sporsmalTil.map((item) => (
                        <SporsmalFullCard key={`til-${item.type}-${item.id}`} item={item} />
                      ))}
                    </div>
                  ) : null}
                </div>
              )}
            </section>
          ) : null}

          {activeTab === 'media' ? (
            <div
              role="tabpanel"
              id={`${tablistId}-panel-media`}
              aria-labelledby={`${tablistId}-media`}
              className="min-w-0"
            >
              {mediaContent}
            </div>
          ) : null}

          {activeTab === 'saker' ? (
            <section
              role="tabpanel"
              id={`${tablistId}-panel-saker`}
              aria-labelledby={`${tablistId}-saker`}
              className="space-y-6"
            >
              <SurfaceCard className="p-4 sm:p-6" padded={false}>
                <h2 className="mb-2 flex items-center gap-2 text-xl font-bold text-foreground">
                  <FileStack className="h-5 w-5 text-brand" />
                  Saker & forslag
                </h2>
                <p className="text-sm text-muted-foreground">
                  Representantforslag, saksordførerroller og temaer samlet for {rep.fornavn} {rep.etternavn}.
                </p>
              </SurfaceCard>

              <SurfaceCard className="p-4 sm:p-6" padded={false}>
                <h3 className="mb-4 font-semibold text-foreground">Representantforslag</h3>
                <SakList
                  saker={profile.broughtUpSaker}
                  emptyMessage="Ingen representantforslag registrert for denne politikeren i inneværende periode."
                />
              </SurfaceCard>

              <SurfaceCard className="p-4 sm:p-6" padded={false}>
                <h3 className="mb-4 flex items-center gap-2 font-semibold text-foreground">
                  <ShieldCheck className="h-4 w-4 text-brand" />
                  Som saksordfører
                </h3>
                <SakList
                  saker={profile.saksordfoererSaker}
                  emptyMessage="Ingen saksordførerroller funnet i Stortingets data for denne perioden."
                />
              </SurfaceCard>

              <SurfaceCard className="p-4 sm:p-6" padded={false}>
                <h3 className="mb-4 flex items-center gap-2 font-semibold text-foreground">
                  <Tags className="h-4 w-4 text-brand" />
                  Temaer
                </h3>
                {profile.topicStats.length === 0 ? (
                  <EmptyState
                    compact
                    title="Ingen temaer å vise ennå"
                    description="Når politikeren er forslagstiller eller saksordfører, vises temaene her."
                  />
                ) : (
                  <div className="space-y-4">
                    {profile.topicStats.map((topic, index) => {
                      const max = profile.topicStats[0]?.count ?? 1;
                      const width = Math.max(8, Math.round((topic.count / max) * 100));
                      return (
                        <div key={topic.name}>
                          <div className="mb-1.5 flex justify-between gap-3 text-sm">
                            <span className="truncate font-medium text-foreground">{topic.name}</span>
                            <span className="whitespace-nowrap text-muted-foreground">{topic.count} saker</span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-muted">
                            <div className="h-full rounded-full bg-brand" style={{ width: `${width}%` }} />
                          </div>
                          {index === 0 ? (
                            <p className="mt-1 text-xs text-muted-foreground">Mest aktivt tema i perioden</p>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </SurfaceCard>
            </section>
          ) : null}
        </div>
      </div>
    </DashboardPage>
  );
}
