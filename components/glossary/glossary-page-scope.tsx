'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import { usePathname } from 'next/navigation';
import { buildGlossaryMatchPatterns, type GlossaryMatchPattern } from '@/lib/glossary/match-patterns';
import type { PublicPoliticalGlossaryTerm } from '@/lib/glossary/types';

type GlossaryPageContextValue = {
  termBySlug: ReadonlyMap<string, PublicPoliticalGlossaryTerm>;
  patterns: GlossaryMatchPattern[];
  tryClaimSlug: (slug: string) => boolean;
};

const GlossaryPageContext = createContext<GlossaryPageContextValue | null>(null);

export function GlossaryPageScope({
  terms,
  children,
}: {
  terms: PublicPoliticalGlossaryTerm[];
  children: ReactNode;
}) {
  const pathname = usePathname();
  const seenSlugsRef = useRef(new Set<string>());

  useEffect(() => {
    seenSlugsRef.current.clear();
  }, [pathname]);

  const termBySlug = useMemo(() => {
    const map = new Map<string, PublicPoliticalGlossaryTerm>();
    for (const term of terms) {
      map.set(term.slug, term);
    }
    return map;
  }, [terms]);

  const patterns = useMemo(() => buildGlossaryMatchPatterns(terms), [terms]);

  const tryClaimSlug = useCallback((slug: string) => {
    if (seenSlugsRef.current.has(slug)) {
      return false;
    }
    seenSlugsRef.current.add(slug);
    return true;
  }, []);

  const value = useMemo(
    () => ({
      termBySlug,
      patterns,
      tryClaimSlug,
    }),
    [termBySlug, patterns, tryClaimSlug],
  );

  if (terms.length === 0) {
    return children;
  }

  return <GlossaryPageContext.Provider value={value}>{children}</GlossaryPageContext.Provider>;
}

export function useGlossaryPage(): GlossaryPageContextValue | null {
  return useContext(GlossaryPageContext);
}