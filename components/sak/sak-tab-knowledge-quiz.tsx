'use client';

import dynamic from 'next/dynamic';

const KnowledgeQuiz = dynamic(
  () => import('@/components/sak/knowledge-quiz').then((m) => m.KnowledgeQuiz),
  { ssr: false, loading: () => null },
);

export function SakTabKnowledgeQuiz(props: { sakId: string; variant: 'pre-vote' }) {
  return <KnowledgeQuiz {...props} />;
}