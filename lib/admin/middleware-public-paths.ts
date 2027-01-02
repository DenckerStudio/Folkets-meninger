import { isAdminCommandSearchE2eMode } from '@/lib/admin/command-search/e2e-mode';
import { isAdminMobilePhase1E2eMode } from '@/lib/admin/mobile-phase1/e2e-mode';
import { isFormbricksE2eMode } from '@/lib/admin/formbricks/e2e-mode';
import { isEditorialInsight2cE2eMode } from '@/lib/admin/editorial-insight/e2e-mode';
import { isGodkjenningQueueE2eMode } from '@/lib/admin/godkjenning/e2e-mode';
import { isPublishingStudioFlowE2eMode } from '@/lib/admin/publishing-studio/e2e-flow-mode';
import {
  isBrukereDetailE2eMode,
  isHenvendelserE2eMode,
} from '@/lib/admin/henvendelser/e2e-mode';
import { isAdminDatakilderIndeksE2eMode } from '@/lib/admin/datakilder-indeks/e2e-mode';
import { isAdminDriftE2eMode } from '@/lib/admin/drift/e2e-mode';
import { isOppfangetInteresseE2eMode } from '@/lib/admin/oppfanget/interesse-signaler/e2e-mode';
import { isSakssokE2eMode } from '@/lib/admin/research/sakssok/e2e-mode';
import { isResearchTabsE2eMode } from '@/lib/admin/research/tabs-e2e-mode';
import { isAdminSakPoll4aE2eMode } from '@/lib/admin/sak-poll/e2e-mode';
import { isHurtigsporE2eMode } from '@/lib/admin/hurtigspor/e2e-mode';
import { isAdminNyhetsbrevE2eMode } from '@/lib/admin/nyhetsbrev/e2e-mode';

/**
 * fm-admin middleware: paths som slipper gjennom uten innlogget admin-økt.
 * Ruten må fortsatt validere cron/agent-nøkkel eller admin-session.
 */
export const FM_ADMIN_MIDDLEWARE_PUBLIC_API_PATHS = [
  '/api/health',
  '/api/admin/ord-vs-handling/ingest',
  '/api/admin/publishing-studio/some-motor/generate',
  '/api/admin/hurtigspor/cron/poll',
  '/api/admin/hurtigspor/cron/tick',
  '/api/internal/admin-notifications/notify',
  '/api/admin/nyhetsbrev/weekly-generate',
  '/api/cron/godkjenning-queue-auto-archive',
] as const;

export function isFmAdminMiddlewarePublicPath(pathname: string): boolean {
  if (pathname === '/ingen-tilgang') return true;
  if (process.env.FM_ADMIN_NOTIFICATIONS_E2E === '1' && pathname === '/e2e/admin-notifications') return true;
  if (pathname === '/api/health') return true;
  if (pathname === '/api/admin/ord-vs-handling/ingest') return true;
  if (pathname === '/api/admin/publishing-studio/some-motor/generate') return true;
  if (pathname === '/api/admin/hurtigspor/cron/poll') return true;
  if (pathname === '/api/admin/hurtigspor/cron/tick') return true;
  if (pathname === '/api/internal/admin-notifications/notify') return true;
  if (pathname === '/api/admin/nyhetsbrev/weekly-generate') return true;
  if (pathname === '/api/cron/godkjenning-queue-auto-archive') return true;
  if (process.env.FM_PUBLISHING_STUDIO_E2E_PAGE === '1' && pathname === '/e2e/publiseringsstudio-tabs') {
    return true;
  }
  if (process.env.FM_PUBLISHING_STUDIO_E2E_SOME === '1' && pathname === '/e2e/publiseringsstudio-some') {
    return true;
  }
  if (
    process.env.FM_PUBLISHING_STUDIO_E2E_SOME_INBOX === '1' &&
    pathname === '/e2e/publiseringsstudio-some-inbox'
  ) {
    return true;
  }
  if (
    process.env.FM_PUBLISHING_STUDIO_E2E_PUBLISH === '1' &&
    pathname === '/e2e/publiseringsstudio-publish-modal'
  ) {
    return true;
  }
  if (isPublishingStudioFlowE2eMode()) {
    if (pathname === '/e2e/publiseringsstudio-flow') return true;
    if (pathname.startsWith('/api/e2e/publiseringsstudio-flow')) return true;
  }
  if (process.env.FM_ADMIN_NAV_E2E === '1') {
    if (pathname === '/e2e/admin-hub-nav') return true;
    if (pathname === '/e2e/admin-sidebar-sheet-close') return true;
    if (pathname === '/e2e/admin-legacy-redirect') return true;
  }
  if (process.env.FM_STATISTIKK_E2E === '1' && pathname === '/e2e/admin-statistikk') {
    return true;
  }
  if (process.env.FM_ADMIN_OVERSIKT_E2E === '1' && pathname === '/e2e/admin-oversikt') {
    return true;
  }
  if (isAdminDriftE2eMode()) {
    if (pathname === '/e2e/admin-drift') return true;
    if (pathname.startsWith('/api/e2e/drift/')) return true;
  }
  if (isOppfangetInteresseE2eMode()) {
    if (pathname === '/e2e/admin-oppfanget-interesse') return true;
    if (pathname.startsWith('/api/e2e/oppfanget/')) return true;
  }
  if (isSakssokE2eMode()) {
    if (pathname === '/e2e/admin-sakssok') return true;
  }
  if (isResearchTabsE2eMode()) {
    if (pathname === '/e2e/admin-research-tabs') return true;
    if (pathname.startsWith('/api/e2e/admin-research-tabs/')) return true;
    if (pathname.startsWith('/api/e2e/oppfanget/interesse-signaler')) return true;
  }
  if (isAdminDatakilderIndeksE2eMode()) {
    if (pathname === '/e2e/admin-datakilder-indeks') return true;
    if (pathname.startsWith('/api/e2e/datakilder-indeks/')) return true;
  }
  if (isGodkjenningQueueE2eMode()) {
    if (pathname === '/e2e/godkjenning-queue') return true;
    if (pathname.startsWith('/api/e2e/godkjenning-queue')) return true;
    if (pathname === '/api/e2e/godkjenning-queue/archive') return true;
  }
  if (isFormbricksE2eMode()) {
    if (pathname === '/e2e/formbricks') return true;
    if (pathname === '/e2e/formbricks/godkjenning') return true;
    if (pathname.startsWith('/api/e2e/formbricks')) return true;
  }
  if (isHenvendelserE2eMode()) {
    if (pathname === '/e2e/henvendelser') return true;
    if (pathname.startsWith('/api/e2e/henvendelser')) return true;
  }
  if (isBrukereDetailE2eMode()) {
    if (pathname === '/e2e/brukere') return true;
    if (pathname.startsWith('/api/e2e/brukere')) return true;
  }
  if (isAdminCommandSearchE2eMode()) {
    if (pathname === '/e2e/admin-command-menu') return true;
    if (pathname === '/e2e/command-search-destinations') return true;
    if (pathname.startsWith('/api/e2e/command-search/')) return true;
  }
  if (isEditorialInsight2cE2eMode()) {
    if (pathname === '/e2e/modernization-2c') return true;
    if (pathname.startsWith('/api/e2e/modernization-2c')) return true;
  }
  if (isAdminSakPoll4aE2eMode()) {
    if (pathname === '/e2e/modernization-4a') return true;
    if (pathname.startsWith('/api/e2e/modernization-4a')) return true;
  }
  if (isAdminMobilePhase1E2eMode()) {
    if (pathname === '/e2e/admin-mobile-phase1') return true;
    if (pathname.startsWith('/api/e2e/mobile-phase1/')) return true;
  }
  if (isHurtigsporE2eMode()) {
    if (pathname === '/e2e/admin-hurtigspor') return true;
    if (pathname.startsWith('/api/e2e/hurtigspor/')) return true;
  }
  if (isAdminNyhetsbrevE2eMode()) {
    if (pathname === '/e2e/admin-nyhetsbrev') return true;
    if (pathname.startsWith('/api/e2e/nyhetsbrev/')) return true;
  }
  return false;
}