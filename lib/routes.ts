/** App routes — dashboard lives under `/dashboard`. */

export const DASHBOARD_PREFIX = '/dashboard';

export const routes = {
  home: '/',
  dashboard: DASHBOARD_PREFIX,
  folketsMeninger: `${DASHBOARD_PREFIX}/folkets-meninger`,
  folketsMeningerForSak: (id: string, opts?: { compose?: boolean }) =>
    `${DASHBOARD_PREFIX}/folkets-meninger?sak=${encodeURIComponent(id)}${opts?.compose ? '&compose=1' : ''}`,
  saker: `${DASHBOARD_PREFIX}/saker`,
  sakerReels: (pollId?: string) =>
    pollId
      ? `${DASHBOARD_PREFIX}/saker/reels?poll=${encodeURIComponent(pollId)}`
      : `${DASHBOARD_PREFIX}/saker/reels`,
  avstemninger: `${DASHBOARD_PREFIX}/avstemninger`,
  minSide: `${DASHBOARD_PREFIX}/min-side`,
  valgomat: `${DASHBOARD_PREFIX}/valgomat`,
  horinger: `${DASHBOARD_PREFIX}/horinger`,
  kalender: `${DASHBOARD_PREFIX}/kalender`,
  horingerIcs: '/api/kalender/horinger.ics',
  politikere: `${DASHBOARD_PREFIX}/politikere`,
  sammenlign: `${DASHBOARD_PREFIX}/sammenlign`,
  partikartet: `${DASHBOARD_PREFIX}/partikartet`,
  representanter: `${DASHBOARD_PREFIX}/representanter`,
  politikerHub: `${DASHBOARD_PREFIX}/politiker-hub`,
  saksganger: `${DASHBOARD_PREFIX}/saksganger`,
  sporsmal: `${DASHBOARD_PREFIX}/sporsmal`,
  tverrsok: `${DASHBOARD_PREFIX}/sok`,
  omOss: '/om-oss',
  faq: '/faq',
  personvern: '/personvern',
  vilkar: '/vilkar',
  omAi: '/om/ai',
  omMetode: '/om/metode',
  apneData: '/apne-data',
  stemmePlus: '/stemme-plus',
  stott: '/stott',
  hvaErAnnerledes: '/#hva-er-annerledes',
  innspill: '/innspill',
  newsletter: '/nyhetsbrev',
  newsletterConfirmed: '/nyhetsbrev/bekreftet',
  newsletterUnsubscribed: '/nyhetsbrev/avmeldt',
  newsletterInvalid: '/nyhetsbrev/ugyldig',
  newsletterSubscribeApi: '/api/newsletter/subscribe',
  newsletterConfirmApi: '/api/newsletter/confirm',
  newsletterUnsubscribeApi: '/api/newsletter/unsubscribe',
  detteSnakkesDetOm: '/dette-snakkes-det-om',
  denneUka: '/denne-uka',
  detteSnakkesDetOmTopic: (id: string) =>
    `/dette-snakkes-det-om/${encodeURIComponent(id)}`,
  blogg: '/blogg',
  bloggPost: (slug: string) => `/blogg/${encodeURIComponent(slug)}`,
  login: '/auth/login',
  glemtPassord: '/auth/glemt-passord',
  tilbakestillPassord: '/auth/tilbakestill-passord',
  completeProfile: '/auth/complete-profile',
  onboarding: '/auth/onboarding',
  politiker: (id: string) => `${DASHBOARD_PREFIX}/politikere/${id}`,
  parti: (name: string) =>
    `${DASHBOARD_PREFIX}/politikere?parti=${encodeURIComponent(name)}`,
  sporsmalDetail: (id: string) => `${DASHBOARD_PREFIX}/sporsmal/${id}`,
  sak: (id: string) => `${DASHBOARD_PREFIX}/sak/${id}`,
  opinion: (id: string) => `${DASHBOARD_PREFIX}/folkets-meninger/${id}`,
  sakEmbed: (id: string) => `/embed/sak/${id}`,
  poll: (id: string) => `${DASHBOARD_PREFIX}/avstemninger/${id}`,
  sharePoll: (id: string) => `/del/${encodeURIComponent(id)}`,
  pollEmbed: (id: string) => `/embed/${encodeURIComponent(id)}`,
  horing: (id: string) => `${DASHBOARD_PREFIX}/horinger/${id}`,
  profile: (id: string) => `/profil/${id}`,
  admin: `${DASHBOARD_PREFIX}/admin`,
  adminGodkjenning: `${DASHBOARD_PREFIX}/admin/godkjenning`,
  adminStatistikk: `${DASHBOARD_PREFIX}/admin/statistikk`,
  adminDriftOgHelse: `${DASHBOARD_PREFIX}/admin/drift`,
  /** @deprecated Bruk `adminStatistikk`. */
  adminStats: `${DASHBOARD_PREFIX}/admin/statistikk`,
  adminReels: `${DASHBOARD_PREFIX}/admin/godkjenning`,
  adminForslag: `${DASHBOARD_PREFIX}/admin/data/appens-fremtid`,
  adminHenvendelser: `${DASHBOARD_PREFIX}/admin/innhold/henvendelser`,
  adminInnholdInnspill: `${DASHBOARD_PREFIX}/admin/innhold/innspill`,
  adminInnspill: `${DASHBOARD_PREFIX}/admin/innhold/innspill`,
  adminKontaktmeldinger: `${DASHBOARD_PREFIX}/admin/innhold/kontaktmeldinger`,
  adminGlossary: `${DASHBOARD_PREFIX}/admin/innhold/begreper`,
  adminBrukere: `${DASHBOARD_PREFIX}/admin/brukere`,
  adminStemmePlus: `${DASHBOARD_PREFIX}/admin/brukere/stemme-plus`,
  adminResearch: `${DASHBOARD_PREFIX}/admin/data/research`,
  adminResearchArgumentkart: `${DASHBOARD_PREFIX}/admin/data/research/argumentkart`,
  adminResearchDebateDrafts: `${DASHBOARD_PREFIX}/admin/data/research/debate-utkast`,
  adminResearchCluster: (id: string) =>
    `${DASHBOARD_PREFIX}/admin/data/research/${encodeURIComponent(id)}`,
  adminResearchTopic: (id: string) =>
    `${DASHBOARD_PREFIX}/admin/data/research/topics/${encodeURIComponent(id)}`,
  adminVurder: `${DASHBOARD_PREFIX}/admin/godkjenning`,
  adminBlogg: `${DASHBOARD_PREFIX}/admin/innhold/blogg`,
  adminDatakilderIndeks: `${DASHBOARD_PREFIX}/admin/data/datakilder-indeks`,
  /** @deprecated Bruk adminDatakilderIndeks (?fane=kilder). */
  adminKilder: `${DASHBOARD_PREFIX}/admin/data/kilder`,
  /** @deprecated Bruk adminDatakilderIndeks (?fane=embeddings). */
  adminEmbeddings: `${DASHBOARD_PREFIX}/admin/data/embeddings`,
  adminValgomatPartistandpunkt: `${DASHBOARD_PREFIX}/admin/data/valgomat-partistandpunkt`,
  adminSak: `${DASHBOARD_PREFIX}/admin/innhold/sak-avstemninger`,
  adminPollThresholdCandidates: `${DASHBOARD_PREFIX}/admin/innhold/sak-avstemninger?fane=kandidater`,
  adminWakeupReports: `${DASHBOARD_PREFIX}/admin/innhold/vekkerklokke-rapport`,
  adminPubliseringsstudio: `${DASHBOARD_PREFIX}/admin/innhold/publiseringsstudio`,
  adminOrdVsHandling: `${DASHBOARD_PREFIX}/admin/innhold/ord-vs-handling`,
  adminVerktoy: `${DASHBOARD_PREFIX}/admin/verktoy`,
  adminRedaksjonsinnsikt: `${DASHBOARD_PREFIX}/admin/innsikt`,
  adminHindsight: `${DASHBOARD_PREFIX}/admin/hindsight`,
  adminSakPoll: (id: string) =>
    `${DASHBOARD_PREFIX}/admin/innhold/sak-avstemninger/${encodeURIComponent(id)}`,
  innsikt: `${DASHBOARD_PREFIX}/innsikt`,
  forslag: `${DASHBOARD_PREFIX}/appens-fremtid`,
  chat: `${DASHBOARD_PREFIX}/chat`,
} as const;

/** Offentlig fm-web (saker, blogg, profiler m.m.). Admin-appen lenker hit — ikke bruk `NEXT_PUBLIC_APP_URL`. */
export const PUBLIC_APP_URL = 'https://www.folkets-meninger.no';

/** Ekstern admin-hub (fm-web redirecter `/dashboard/admin` hit). */
export const ADMIN_URL = 'https://fm-admin.heyklever.app';

/** 308-mål for fm-web `/dashboard/admin` (bevarer path og query). */
export function fmWebAdminExternalUrl(pathname: string, search = ''): string {
  const origin = ADMIN_URL.replace(/\/+$/, '');
  const path = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${origin}${path}${search}`;
}

export function isExternalHref(href: string): boolean {
  return /^https?:\/\//i.test(href);
}

/** Åpne ekstern URL uten Next.js prefetch (bruk i stedet for `router.push` på ADMIN_URL). */
export function openExternalHref(href: string, options?: { newTab?: boolean }): void {
  if (typeof window === 'undefined') return;
  if (options?.newTab ?? true) {
    window.open(href, '_blank', 'noopener,noreferrer');
    return;
  }
  window.location.assign(href);
}

export function isDashboardPath(pathname: string): boolean {
  return pathname === DASHBOARD_PREFIX || pathname.startsWith(`${DASHBOARD_PREFIX}/`);
}

/** Presentation only: public blog retains its canonical URLs and never becomes an authenticated route. */
export function isBloggPath(pathname: string): boolean {
  return pathname === routes.blogg || pathname.startsWith(`${routes.blogg}/`);
}

export function isDashboardChromePath(pathname: string): boolean {
  return isDashboardPath(pathname) || isBloggPath(pathname);
}

/** `/dashboard` has no page of its own. Guests and members both land on Saker. */
export function dashboardIndexRedirect(pathname: string): string | null {
  if (pathname === routes.dashboard) return routes.saker;
  return null;
}

/** Public issue pages linked from the landing page. */
export function isPublicDashboardSakPath(pathname: string): boolean {
  return /^\/dashboard\/sak\/[^/]+$/.test(pathname);
}

/** Public politician explorer and profile pages (Stortinget open data). */
export function isPublicDashboardPolitikerPath(pathname: string): boolean {
  return (
    pathname === routes.politikere ||
    pathname.startsWith(`${routes.politikere}/`)
  );
}

/** Public Nei/Blank/Ja ballots — guests can read; voting requires login. */
export function isPublicDashboardAvstemningPath(pathname: string): boolean {
  return pathname === routes.avstemninger || /^\/dashboard\/avstemninger\/[^/]+$/.test(pathname);
}

/**
 * Generated Open Graph / Twitter images for public share pages. Crawlers fetch
 * these without cookies, so they must never be login-gated.
 */
export function isPublicDashboardShareImagePath(pathname: string): boolean {
  return /^\/dashboard\/(sak|avstemninger|folkets-meninger)\/[^/]+\/(opengraph|twitter)-image(-[\w-]+)?$/.test(
    pathname,
  );
}

/** OG/Twitter image routes under `/del/` (public share widget). */
export function isPublicDelShareImagePath(pathname: string): boolean {
  return /^\/del\/[^/]+\/(opengraph|twitter)-image$/.test(pathname);
}

export function isPublicShareImagePath(pathname: string): boolean {
  return isPublicDashboardShareImagePath(pathname) || isPublicDelShareImagePath(pathname);
}

/** Public Saker (Stortingssaker) — guests can read; holdninger krever innlogging. */
export function isPublicDashboardSakerPath(pathname: string): boolean {
  return pathname === routes.saker || pathname.startsWith(`${routes.saker}/`);
}

/** @deprecated Use `isPublicDashboardSakerPath`. */
export function isPublicDashboardUtforskPath(pathname: string): boolean {
  return isPublicDashboardSakerPath(pathname);
}

/** Legacy chat URL — redirects to Saker and opens the overlay. */
export function isPublicDashboardChatPath(pathname: string): boolean {
  return pathname === routes.chat;
}

/** Public Folkets meninger list and detail — posting requires login. */
export function isPublicDashboardFolketsMeningerPath(pathname: string): boolean {
  return (
    pathname === routes.folketsMeninger ||
    /^\/dashboard\/folkets-meninger\/[^/]+$/.test(pathname)
  );
}

/** Stortinget hearings — guests can read; innspill/comments require login. */
export function isPublicDashboardHoringerPath(pathname: string): boolean {
  return pathname === routes.horinger || pathname.startsWith(`${routes.horinger}/`);
}

/** Parliamentary calendar — read-only for guests. */
export function isPublicDashboardKalenderPath(pathname: string): boolean {
  return pathname === routes.kalender;
}

/** Open insight — anonymous aggregate vote stats (read-only for guests). */
export function isPublicDashboardInnsiktPath(pathname: string): boolean {
  return pathname === routes.innsikt;
}

/** Written/oral questions from Stortinget — guests can read; follow/save requires login. */
export function isPublicDashboardSporsmalPath(pathname: string): boolean {
  return pathname === routes.sporsmal || /^\/dashboard\/sporsmal\/[^/]+$/.test(pathname);
}

/** Tverrsøk på tvers av saker, høringer, blogg og media — offentlig lesing. */
export function isPublicDashboardTverrsokPath(pathname: string): boolean {
  return pathname === routes.tverrsok;
}

/** Valgomat dashboard — utloggede kan gjennomføre flyten og se partisamsvar. */
export function isPublicDashboardValgomatPath(pathname: string): boolean {
  return pathname === routes.valgomat || pathname.startsWith(`${routes.valgomat}/`);
}

/** Side-ved-side-sammenligning av partier og politikere (åpen data). */
export function isPublicDashboardSammenlignPath(pathname: string): boolean {
  return pathname === routes.sammenlign || pathname.startsWith(`${routes.sammenlign}/`);
}

/** Partikartet — partienighet på tvers av saker (åpen data). */
export function isPublicDashboardPartikartetPath(pathname: string): boolean {
  return pathname === routes.partikartet || pathname.startsWith(`${routes.partikartet}/`);
}

export function isPublicProfilePath(pathname: string): boolean {
  return /^\/profil\/[^/]+$/.test(pathname);
}

/** Marketing routes (landing + innspill): marketing header/footer, full-width layout. */
export function isMarketingPath(pathname: string): boolean {
  return (
    pathname === routes.home ||
    pathname === routes.innspill ||
    pathname === routes.omOss ||
    pathname === routes.faq ||
    pathname === routes.newsletter ||
    pathname === routes.newsletterConfirmed ||
    pathname === routes.newsletterUnsubscribed ||
    pathname === routes.newsletterInvalid ||
    pathname === routes.personvern ||
    pathname === routes.vilkar ||
    pathname === routes.omAi ||
    pathname === routes.omMetode ||
    pathname === routes.apneData ||
    pathname === routes.stemmePlus ||
    pathname === routes.stott
  );
}

/** Offentlige sider med landing-header (inkl. søk i toppmenyen). */
export function isPublicLandingHeaderPath(pathname: string): boolean {
  return (
    isMarketingPath(pathname) ||
    pathname === routes.denneUka ||
    pathname === routes.detteSnakkesDetOm ||
    pathname.startsWith(`${routes.detteSnakkesDetOm}/`)
  );
}

export function isEmbedPath(pathname: string): boolean {
  return pathname.startsWith('/embed/');
}

/** Public shareable poll widget page (Nei / Blank / Ja). */
export function isSharePollPath(pathname: string): boolean {
  return /^\/del\/[^/]+$/.test(pathname);
}
