'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, MessageSquare } from 'lucide-react';
import { routes } from '@/lib/routes';
import { touchTargetLinkClass } from '@/lib/touch-target';
import {
  buildSakNextStepActions,
  type SakNextStepAction,
  type SakNextStepHints,
} from '@/lib/sak/sak-next-step';
import { cn } from '@/lib/utils';

const DEFAULT_HINTS: SakNextStepHints = {
  isDedicatedResearchSak: false,
  outcomeKind: 'pending',
  hasPartyStances: false,
  similarPreview: [],
};

function isOptionalAction(
  action: SakNextStepAction,
): action is Exclude<SakNextStepAction, { kind: 'share' } | { kind: 'explore' } | { kind: 'discussion' }> {
  return action.kind !== 'share' && action.kind !== 'explore' && action.kind !== 'discussion';
}

export function SakNextStepCard({
  sakId,
}: {
  sakId: string;
  title?: string;
  summary?: string;
}) {
  const [hints, setHints] = useState<SakNextStepHints>(DEFAULT_HINTS);
  useEffect(() => {
    let cancelled = false;

    async function loadHints() {
      try {
        const res = await fetch(`/api/dashboard/sak/${encodeURIComponent(sakId)}/next-step-hints`, {
          credentials: 'same-origin',
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { hints?: SakNextStepHints };
        if (data.hints && !cancelled) {
          setHints(data.hints);
        }
      } catch {
        // Valgfrie steg faller bort; deling og utforsk fungerer uten API.
      }
    }

    void loadHints();
    return () => {
      cancelled = true;
    };
  }, [sakId]);

  const actions = buildSakNextStepActions(hints, sakId);
  const discussion = actions.find((action) => action.kind === 'discussion');
  const optionalActions = actions.filter(isOptionalAction);

  return (
    <div className="mt-4 rounded-2xl border border-border bg-card p-4">
      <h3 className="text-base font-semibold text-foreground">Takk for at du sa din mening</h3>
      <p className="mt-1 text-sm text-muted-foreground">Holdningen er registrert. Du kan også lese andres begrunnelser og utdype din egen mening.</p>

      <div className="mt-4 flex flex-col gap-2">
        {discussion ? (
          <Link
            href={discussion.href}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-brand-foreground hover:bg-brand/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
            {discussion.label}
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
        ) : null}
        <Link
          href={routes.saker}
          className={cn(touchTargetLinkClass, 'text-sm text-brand hover:underline')}
        >
          Se flere saker
        </Link>

        {optionalActions.length > 0 ? (
          <ul className="mt-1 flex flex-col gap-1 border-t border-border pt-3">
            {optionalActions.map((action) => {
              if (action.kind === 'similar-section' || action.kind === 'party-votes') {
                return (
                  <li key={`${action.kind}-${action.href}`}>
                    <Link
                      href={action.href}
                      className={cn(touchTargetLinkClass, 'text-sm text-brand hover:underline')}
                    >
                      {action.label}
                    </Link>
                  </li>
                );
              }
              if (action.kind === 'similar-item') {
                return (
                  <li key={action.href} className="pl-3">
                    <Link
                      href={action.href}
                      className={cn(
                        touchTargetLinkClass,
                        'text-sm text-muted-foreground hover:text-brand hover:underline',
                      )}
                    >
                      {action.title}
                    </Link>
                  </li>
                );
              }
              return null;
            })}
          </ul>
        ) : null}
      </div>
    </div>
  );
}