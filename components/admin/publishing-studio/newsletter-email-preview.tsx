import type { ReactNode } from 'react';
import type { NewsletterDraftItem } from '@/lib/admin/publishing-studio/newsletter-checklist';
import { cn } from '@/lib/utils';

type Props = {
  subject: string;
  preheader: string;
  introText: string;
  items: NewsletterDraftItem[];
  viewport: 'desktop' | 'mobile';
};

export function NewsletterEmailPreview({ subject, preheader, introText, items, viewport }: Props) {
  const frameClass =
    viewport === 'mobile' ? 'mx-auto max-w-[22rem]' : 'mx-auto max-w-2xl';

  return (
    <EmailFrame
      className={cn('rounded-xl border border-border bg-muted/20 p-3 sm:p-4', frameClass)}
      viewport={viewport}
    >
      <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <div className="border-b border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
          <p className="font-medium text-foreground">Folkets Meninger</p>
          <p>{preheader.trim() || 'Forhåndstekst vises her i innboksen …'}</p>
        </div>
        <div className="space-y-4 px-4 py-5">
          <h3 className="text-lg font-semibold text-foreground">
            {subject.trim() || 'Emnelinje for nyhetsbrevet'}
          </h3>
          {introText.trim() ? (
            <p className="whitespace-pre-wrap text-sm text-foreground">{introText}</p>
          ) : (
            <p className="text-sm text-muted-foreground">Skriv en kort intro til utgaven …</p>
          )}
          <ul className="space-y-3">
            {items.map((item) => (
              <li key={item.id} className="rounded-lg border border-border p-3">
                <p className="font-medium text-foreground">{item.title}</p>
                {item.teaser ? (
                  <p className="mt-1 text-sm text-muted-foreground">{item.teaser}</p>
                ) : null}
                <p className="mt-2 truncate text-xs text-brand">{item.url}</p>
              </li>
            ))}
          </ul>
          {items.length === 0 ? (
            <p className="text-sm text-muted-foreground">Ingen artikler eller saker valgt ennå.</p>
          ) : null}
        </div>
      </div>
    </EmailFrame>
  );
}

function EmailFrame({
  children,
  className,
  viewport,
}: {
  children: ReactNode;
  className?: string;
  viewport: 'desktop' | 'mobile';
}) {
  return (
    <div className={className} aria-label={`E-postforhåndsvisning ${viewport}`}>
      {children}
    </div>
  );
}