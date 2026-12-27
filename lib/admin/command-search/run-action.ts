import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { buildWeeklyNewsletterDraft } from '@/lib/admin/publishing-studio/weekly-newsletter/build-html';
import { loadWeeklyNewsletterSources } from '@/lib/admin/publishing-studio/weekly-newsletter/build-sources';
import { createNewsletterDraftForAdmin } from '@/lib/admin/publishing-studio/service';
import {
  adminQuickActionHref,
  isAdminCommandQuickActionId,
} from '@/lib/admin/command-search/quick-actions';
import { requestPublicHomeRevalidation } from '@/lib/admin/command-search/revalidate-home';
import type { AdminCommandActionResult, AdminCommandQuickActionId } from '@/lib/admin/command-search/types';

export async function runAdminCommandQuickAction(
  actionId: AdminCommandQuickActionId,
  adminUserId: string,
): Promise<AdminCommandActionResult> {
  switch (actionId) {
    case 'shlink-open': {
      const href = adminQuickActionHref('shlink-open');
      return {
        ok: true,
        message: 'Åpner kortlenker — fyll inn URL der før du lagrer.',
        href: href ?? undefined,
      };
    }
    case 'weekly-newsletter-draft': {
      if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
        return { ok: false, error: 'Serveren er ikke konfigurert for utkast', status: 503 };
      }
      const sources = await loadWeeklyNewsletterSources();
      const built = buildWeeklyNewsletterDraft(sources);
      const stored = await createNewsletterDraftForAdmin(
        {
          subject: built.subject,
          preheader: built.preheader,
          intro_text: built.html.slice(0, 8000),
          items: [],
          workflow_status: 'draft',
        },
        adminUserId,
      );
      if (stored.tableMissing) {
        return {
          ok: false,
          error: 'Database-tabellen for nyhetsbrev-utkast mangler ennå.',
          status: 503,
        };
      }
      if (!stored.draft) {
        return { ok: false, error: 'Kunne ikke lagre nyhetsbrev-utkastet.', status: 500 };
      }
      const href = `${adminHubRoutes.innhold.publiseringsstudio}?fane=nyhetsbrev&utkast=${encodeURIComponent(stored.draft.id)}`;
      return {
        ok: true,
        message: 'Ukens nyhetsbrev er lagret som utkast — ingenting er sendt.',
        href,
      };
    }
    case 'revalidate-home': {
      const result = await requestPublicHomeRevalidation();
      if (!result.ok) {
        return { ok: false, error: result.error, status: result.status };
      }
      return {
        ok: true,
        message: 'Forespørsel om oppdatert forside er sendt til folkets-meninger.no.',
      };
    }
    default: {
      const _exhaustive: never = actionId;
      return _exhaustive;
    }
  }
}

export function parseAdminCommandActionBody(
  body: unknown,
): { ok: true; actionId: AdminCommandQuickActionId } | { ok: false; error: string } {
  const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : null;
  const raw = typeof record?.action === 'string' ? record.action.trim() : '';
  if (!isAdminCommandQuickActionId(raw)) {
    return { ok: false, error: 'Ukjent handling' };
  }
  return { ok: true, actionId: raw };
}