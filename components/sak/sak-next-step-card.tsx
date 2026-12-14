'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShareTrigger } from '@/components/share/share-trigger';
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
): action is Exclude<SakNextStepAction, { kind: 'share' } | { kind: 'explore' }> {
  return action.kind !== 'share' && action.kind !== 'explore';
}

export function SakNextStepCard({
  sakId,
  title,
  summary,
}: {
  sakId: string;
  title?: string;
  summary?: string;
}) {
  const [hints, setHints] = useState<SakNextStepHints>(DEFAULT_HINTS);
  const sakUrl = routes.sak(sakId);
  const shareTitle = title?.trim() || 'Saken';
  const shareText = `Se denne saken på Folkets Meninger: ${shareTitle}`;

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

  const optionalActions = buildSakNextStepActions(hints, sakId).filter(isOptionalAction);

  return (
    <div className="mt-4 rounded-2xl border border-border bg-card p-4">
      <h3 className="text-base font-semibold text-foreground">Takk for at du sa din mening</h3>
      <p className="mt-1 text-sm text-muted-foreground">Hva vil du gjøre nå?</p>

      <div className="mt-4 flex flex-col gap-2">
        <ShareTrigger
          label="Del saken"
          dialogTitle="Del saken"
          url={sakUrl}
          title={shareTitle}
          text={shareText}
          description={summary}
          previewImageUrl={`${sakUrl}/opengraph-image`}
          className="w-full justify-center"
        />

        <Link
          href={routes.utforsk}
          className={cn(touchTargetLinkClass, 'text-sm text-brand hover:underline')}
        >
          Utforsk flere saker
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