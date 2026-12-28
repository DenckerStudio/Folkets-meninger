'use client';

type Props = {
  html: string;
  title?: string;
  className?: string;
};

/** Forhåndsvis HTML uten å injisere markup i dokumentet (sandbox uten script). */
export function WeeklyHtmlSandboxPreview({ html, title = 'Forhåndsvisning', className }: Props) {
  return (
    <iframe
      title={title}
      sandbox="allow-same-origin"
      srcDoc={html}
      className={className ?? 'h-[min(70vh,36rem)] w-full rounded-lg border-0 bg-white'}
    />
  );
}