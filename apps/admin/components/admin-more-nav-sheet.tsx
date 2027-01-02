'use client';

import { useCallback, useEffect, useId, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { X } from 'lucide-react';
import { adminHubSections } from '@/lib/admin/nav';
import { adminNavIsActive } from '@/lib/admin/nav';
import { cn } from '@/lib/utils';
import { touchTargetIconButtonClass, touchTargetLinkClass } from '@/lib/touch-target';
import { useBodyOverlayFlag } from '@/hooks/use-body-overlay';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function getFocusableElements(root: HTMLElement | null): HTMLElement[] {
  if (!root) return [];
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.offsetParent !== null || el.getClientRects().length > 0,
  );
}

type AdminMoreNavSheetProps = {
  open: boolean;
  onClose: () => void;
  navBadgeCounts?: Record<string, number>;
  cmsHref?: string | null;
};

export function AdminMoreNavSheet({
  open,
  onClose,
  navBadgeCounts = {},
  cmsHref = null,
}: AdminMoreNavSheetProps) {
  const pathname = usePathname() ?? '';
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const titleId = useId();
  const panelRef = useRef<HTMLElement>(null);
  useBodyOverlayFlag(open);

  const close = useCallback(() => onClose(), [onClose]);

  useEffect(() => {
    if (!open) return;

    const closeButton = panelRef.current?.querySelector<HTMLButtonElement>('[data-sheet-close]');
    closeButton?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close();
        return;
      }
      if (e.key !== 'Tab') return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusables = getFocusableElements(panel);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const inside = active != null && panel.contains(active);
      if (e.shiftKey && (!inside || active === first)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (!inside || active === last)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, close]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 md:hidden" role="presentation">
      <button
        type="button"
        className="absolute inset-0 bg-black/40"
        aria-label="Lukk meny"
        onClick={close}
      />
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="absolute inset-x-0 bottom-0 flex max-h-[min(85vh,40rem)] flex-col rounded-t-2xl border border-border bg-background shadow-xl"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3">
          <h2 id={titleId} className="text-base font-semibold text-foreground">
            Alle admin-sider
          </h2>
          <button
            type="button"
            data-sheet-close
            onClick={close}
            className={cn(touchTargetIconButtonClass, 'rounded-lg text-muted-foreground hover:bg-muted/50')}
            aria-label="Lukk"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <nav
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          aria-label="Utvidet admin-navigasjon"
        >
          {adminHubSections.map((section) => (
            <div key={section.id} className="mb-4">
              <p className="px-2 pb-1 text-xs font-medium text-muted-foreground">{section.label}</p>
              <ul className="space-y-0.5">
                {section.items.map((item) => {
                  if (item.status !== 'active' || !item.href) return null;
                  const active = adminNavIsActive(pathname, item.href, search ? `?${search}` : '');
                  const badge =
                    item.badgeCountKey && navBadgeCounts[item.badgeCountKey]
                      ? navBadgeCounts[item.badgeCountKey]
                      : null;
                  return (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        onClick={close}
                        className={cn(
                          touchTargetLinkClass,
                          'flex w-full items-center justify-between gap-2 rounded-xl px-3 text-sm font-medium',
                          active
                            ? 'bg-brand/10 text-brand'
                            : 'text-foreground hover:bg-muted/50',
                        )}
                        aria-current={active ? 'page' : undefined}
                      >
                        <span>{item.title}</span>
                        {badge != null && badge > 0 ? (
                          <span aria-label={item.badgeCountKey === 'godkjenning_pending' ? `${badge} i innlastet kø` : `${badge} registrerte`} className="rounded-full bg-brand px-2 py-0.5 text-xs font-semibold text-white tabular-nums">
                            {badge > 99 ? '99+' : badge}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          {cmsHref ? (
            <div className="border-t border-border pt-3">
              <p className="px-2 pb-1 text-xs font-medium text-muted-foreground">CMS</p>
              <a
                href={cmsHref}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  touchTargetLinkClass,
                  'flex w-full rounded-xl px-3 text-sm font-medium text-foreground hover:bg-muted/50',
                )}
              >
                Åpne i Payload CMS
              </a>
            </div>
          ) : null}
        </nav>
      </aside>
    </div>
  );
}