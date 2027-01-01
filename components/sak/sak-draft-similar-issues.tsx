import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SakSectionHeading } from '@/components/sak/sak-meta';
import type { PublishedSimilarIssueLink } from '@/lib/issue-content-drafts/similar-issue-links';
import { cn } from '@/lib/utils';

export function SakDraftSimilarIssues({ items }: { items: readonly PublishedSimilarIssueLink[] }) {
  if (items.length === 0) return null;

  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6">
      <SakSectionHeading title="Mulig relaterte saker" icon="file-text" iconClassName="h-5 w-5 text-brand" />
      <p className="mt-1 text-sm text-muted-foreground">Forslag med felles ord i offisielle titler eller sakens kildedokument. Se kildene for å vurdere sammenhengen.</p>
      <ul className="mt-4 space-y-3">
        {items.map((item) => (
          <li key={item.id} className="space-y-2 rounded-lg border border-border bg-muted/40 px-3 py-3">
            <Link
              href={item.href}
              className={cn(
                'group flex min-h-11 items-start justify-between gap-3 rounded-lg py-2 transition-colors',
                'hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              )}
            >
              <span className="min-w-0 break-words text-sm font-medium text-foreground [overflow-wrap:anywhere] group-hover:text-brand">
                {item.title}
              </span>
              <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground group-hover:text-brand" aria-hidden />
            </Link>
            <p className="text-xs text-muted-foreground">
              Felles nøkkelord: {item.evidence.terms.join(', ')}
            </p>
            {item.evidence.passage ? (
              <div className="space-y-1 text-sm">
                <p className="text-xs font-medium text-muted-foreground">Registrert utdrag fra denne sakens kildedokument</p>
                <blockquote className="text-foreground">«{item.evidence.passage.quote}»</blockquote>
                <a href={item.evidence.passage.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">
                  {item.evidence.passage.documentTitle}
                </a>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">Kobling via Stortingets offisielle sakstitler.</p>
            )}
            <a href={item.officialUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">
              Relatert sak hos Stortinget
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
