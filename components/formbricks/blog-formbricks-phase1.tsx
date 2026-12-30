'use client';

import { useRef } from 'react';
import { FormbricksBlogFeedbackBlock } from '@/components/formbricks/formbricks-blog-feedback-block';
import { FormbricksBlogReadTracker } from '@/components/formbricks/formbricks-blog-read-tracker';

type Props = {
  slug: string;
  forceFeedbackVisible?: boolean;
};

export function BlogFormbricksPhase1({ slug, forceFeedbackVisible = false }: Props) {
  const articleEndRef = useRef<HTMLDivElement>(null);

  return (
    <>
      <div ref={articleEndRef} className="h-px w-full" aria-hidden />
      <FormbricksBlogReadTracker articleEndRef={articleEndRef} />
      <div className="mt-8">
        <FormbricksBlogFeedbackBlock
          slug={slug}
          articleEndRef={articleEndRef}
          forceVisible={forceFeedbackVisible}
        />
      </div>
    </>
  );
}