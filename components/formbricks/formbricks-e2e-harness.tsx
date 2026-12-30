'use client';

import { useRef } from 'react';
import { FormbricksBlogFeedbackBlock } from '@/components/formbricks/formbricks-blog-feedback-block';
import { FormbricksSearchFeedbackBlock } from '@/components/formbricks/formbricks-search-feedback-block';

export function FormbricksE2eHarness() {
  const articleEndRef = useRef<HTMLDivElement>(null);

  return (
    <div className="space-y-8">
      <div ref={articleEndRef} className="h-px" aria-hidden />
      <FormbricksBlogFeedbackBlock slug="e2e-artikkel" articleEndRef={articleEndRef} forceVisible />
      <FormbricksSearchFeedbackBlock open forceVisible />
    </div>
  );
}