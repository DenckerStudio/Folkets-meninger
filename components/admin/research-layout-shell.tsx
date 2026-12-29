import type { ReactNode } from 'react';
import { Radar } from 'lucide-react';
import { ResearchHubNav } from '@/components/admin/motion/research-hub-nav';
import { ResearchInView } from '@/components/admin/motion/in-view';
import { ResearchMotionConfig } from '@/components/admin/motion/research-motion-config';
import type { ResearchLayoutTab } from '@/lib/admin/research/hub-tab';
import { cn } from '@/lib/utils';

const TAB_LEAD: Partial<Record<ResearchLayoutTab, string>> = {
  oppfanget:
    'Saker og aksjoner vi har fanget opp, med kilder. Tall og kilder er ikke verifisert her.',
  temaer: 'Temaoversikt fra interessesignaler. Brukes internt til å se hva som går igjen.',
  sakssok:
    'Skriv en problemstilling og få en lagret saksmappe med kilder fra Stortinget, Lovdata, nyheter og fagfelt. Lokale modeller tolker ikke retten — vurder lovutdrag selv.',
  debatt: 'Oppsummerte debattfunn som utkast — ingenting publiseres uten godkjenning.',
  'ai-minne': 'Søk i og legg til felles AI-minne for produkt og redaksjon.',
  argumentkart: 'Ukentlige argumentoversikter per tema, basert på kilder og kommentarer.',
};

type Props = {
  active: ResearchLayoutTab;
  spikeBadgeActive?: boolean;
  devPreview?: string;
  description?: ReactNode;
  previewMock?: boolean;
  children: ReactNode;
  className?: string;
};

export function ResearchLayoutShell({
  active,
  spikeBadgeActive = false,
  devPreview,
  description,
  previewMock,
  children,
  className,
}: Props) {
  const lead = description ?? TAB_LEAD[active] ?? null;

  return (
    <ResearchMotionConfig>
    <div className={cn('mx-auto max-w-6xl space-y-6 px-4 py-6', className)} lang="nb-NO">
      <header className="space-y-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground">
          <Radar className="h-6 w-6 text-brand" aria-hidden />
          Research
        </h1>
        {lead ? <p className="max-w-3xl text-sm text-muted-foreground">{lead}</p> : null}
        <ResearchHubNav
          active={active}
          spikeBadgeActive={spikeBadgeActive}
          devPreview={devPreview}
        />
        {previewMock ? (
          <p className="text-xs text-amber-700 dark:text-amber-400">
            Forhåndsvisning med mock-data (kun utvikling).
          </p>
        ) : null}
      </header>

      <ResearchInView once>
        <div data-testid={`research-panel-${active}`}>{children}</div>
      </ResearchInView>
    </div>
    </ResearchMotionConfig>
  );
}