'use client';

import {
  segmentPartyInlineText,
  type PartyInlineSegment,
} from '@/lib/saker/party-inline-match';
import { PartyInlinePreview } from '@/components/saker/party-inline-preview';
import { usePartyInlineMarkRegistry } from '@/components/saker/party-inline-mark-context';
import { GlossaryRichText } from '@/components/glossary/glossary-rich-text';
import { cn } from '@/lib/utils';

function renderSegments(segments: PartyInlineSegment[], keyPrefix: string) {
  return segments.map((segment, index) => {
    if (segment.kind === 'text') {
      return <GlossaryRichText key={`${keyPrefix}-t-${index}`} text={segment.value} />;
    }
    return (
      <PartyInlinePreview key={`${keyPrefix}-p-${index}`} partyId={segment.partyId}>
        {segment.value}
      </PartyInlinePreview>
    );
  });
}

type PartyInlinePlainTextProps = {
  text: string;
  className?: string;
  as?: 'p' | 'span' | 'div';
};

export function PartyInlinePlainText({
  text,
  className,
  as: Tag = 'span',
}: PartyInlinePlainTextProps) {
  const registry = usePartyInlineMarkRegistry();

  if (!text) return null;

  const { segments, newlyClaimed } = text.trim()
    ? segmentPartyInlineText(text, registry.claimedIds)
    : { segments: [{ kind: 'text' as const, value: text }], newlyClaimed: [] as string[] };
  if (newlyClaimed.length > 0) {
    registry.claimPartyIds(newlyClaimed);
  }

  return <Tag className={cn(className)}>{renderSegments(segments, 'pi')}</Tag>;
}