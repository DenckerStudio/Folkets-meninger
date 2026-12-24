'use client';

import { useMemo, type ReactNode } from 'react';
import { enrichPlainText } from '@/lib/glossary/enrich-plain-text';
import { GlossaryTermTooltip } from '@/components/glossary/glossary-term-tooltip';
import { useGlossaryPage } from '@/components/glossary/glossary-page-scope';

type GlossaryRichTextProps = {
  text: string;
  className?: string;
  isolateInteraction?: boolean;
};

export function GlossaryRichText({
  text,
  className,
  isolateInteraction = false,
}: GlossaryRichTextProps): ReactNode {
  const glossary = useGlossaryPage();

  const segments = useMemo(() => {
    if (!glossary) {
      return [{ kind: 'text' as const, value: text }];
    }
    return enrichPlainText(text, {
      patterns: glossary.patterns,
      tryClaimSlug: glossary.tryClaimSlug,
    });
  }, [glossary, text]);

  if (!glossary) {
    return text;
  }

  return (
    <span className={className}>
      {segments.map((segment, index) => {
        if (segment.kind === 'text') {
          return <span key={index}>{segment.value}</span>;
        }
        const term = glossary.termBySlug.get(segment.slug);
        if (!term) {
          return <span key={index}>{segment.value}</span>;
        }
        return (
          <GlossaryTermTooltip key={index} term={term} isolateInteraction={isolateInteraction}>
            {segment.value}
          </GlossaryTermTooltip>
        );
      })}
    </span>
  );
}