import { cache } from 'react';
import { getSakPageBundle as loadSakPageBundle } from '@/lib/stortinget';

/** Én forespørsel per React-render (metadata + page deler resultat). */
export const getSakPageBundle = cache(loadSakPageBundle);