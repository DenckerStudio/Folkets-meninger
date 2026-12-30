import type { Metadata } from 'next';
import { Suspense } from 'react';
import { TverrsokClient } from '@/components/search/tverrsok-client';

export const metadata: Metadata = {
  title: 'Søk',
  description: 'Søk på tvers av saker, høringer, blogg, spørsmål og politikere i media.',
};

export default function TverrsokPage() {
  return (
    <div className="space-y-6">
      <header className="space-y-1" data-tour-mobile="sok">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Søk</h1>
        <p className="text-sm text-muted-foreground">
          Finn saker, spørsmål, blogginnlegg og medieopptredener fra ett sted.
        </p>
      </header>
      <Suspense fallback={null}>
        <TverrsokClient />
      </Suspense>
    </div>
  );
}