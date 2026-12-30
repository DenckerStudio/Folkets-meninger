import type { FagmedierKildetype } from '@/lib/admin/research/fagmedier/config';

export type SakssokSourceHit = {
  id: string;
  title: string;
  url: string;
  domain: string;
  snippet: string;
  publishedAt: string | null;
  sourceType:
    | 'stortinget'
    | 'lovdata'
    | 'eurlex'
    | 'regjeringen'
    | 'media'
    | 'fagmedium'
    | 'etat'
    | 'interesseorganisasjon'
    | 'web';
  bodyText?: string;
  /** Fulltekst før vindusutdrag til LLM (Storting m.m.). */
  bodyTextFull?: string;
  unreadable?: boolean;
  kildetype?: FagmedierKildetype;
  outlet?: string;
};