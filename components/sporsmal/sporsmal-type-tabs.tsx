import Link from 'next/link';
import type { SporsmalType } from '@/lib/stortinget';
import { sporsmalTypeLabel } from '@/lib/stortinget-sporsmal';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import {
  sectionTabsSurfaceClassName,
  sectionTabsRowClassName,
  sectionTabTriggerClassName,
} from '@/components/dashboard/section-tabs';

type SporsmalTypeTabsProps = {
  activeType: SporsmalType;
  sesjonId: string;
  className?: string;
};

export function SporsmalTypeTabs({ activeType, sesjonId, className }: SporsmalTypeTabsProps) {
  const typeHref = (nextType: SporsmalType) => {
    const params = new URLSearchParams({ type: nextType, sesjonId });
    return `${routes.sporsmal}?${params.toString()}`;
  };

  return (
    <nav aria-label="Spørsmålstyper" className={cn('min-w-0', sectionTabsSurfaceClassName, className)}>
      <div className={sectionTabsRowClassName}>
        {(['skriftligesporsmal', 'sporretimesporsmal', 'interpellasjoner'] as SporsmalType[]).map((t) => {
          const selected = t === activeType;
          return (
            <Link
              key={t}
              href={typeHref(t)}
              aria-current={selected ? 'page' : undefined}
              className={sectionTabTriggerClassName(selected)}
            >
              {sporsmalTypeLabel(t)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
