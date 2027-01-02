import Link from 'next/link';
import { sectionTabsRowClassName, sectionTabTriggerClassName } from '@/components/dashboard/section-tabs';
import { routes } from '@/lib/routes';
import type { BlogCategory } from '@/lib/blog/types';

type BlogCategoryChipsProps = {
  categories: BlogCategory[];
  activeSlug?: string | null;
};

export function BlogCategoryChips({ categories, activeSlug }: BlogCategoryChipsProps) {
  const active = activeSlug ?? null;
  return (
    <nav className={`${sectionTabsRowClassName} border-b border-border`} aria-label="Tema">
      <Link href={routes.blogg} aria-current={!active ? 'page' : undefined} className={sectionTabTriggerClassName(!active)}>Alle</Link>
      {categories.map((category) => (
        <Link key={category.slug} href={`${routes.blogg}/tema/${encodeURIComponent(category.slug)}`}
          aria-current={active === category.slug ? 'page' : undefined}
          className={sectionTabTriggerClassName(active === category.slug)}>
          {category.name}
        </Link>
      ))}
    </nav>
  );
}
