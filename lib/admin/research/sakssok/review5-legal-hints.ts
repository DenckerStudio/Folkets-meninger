import type { LegalSearchHints } from '@/lib/admin/research/sakssok/local-ai';

/** Ekte hint fra gemma4:12b-it-qat (REVIEW5, head a5358a88). */
export const REVIEW5_LEGAL_HINTS: Record<string, LegalSearchHints> = {
  'Tesla FSD godkjenning i Norge': {
    lawTitles: [
      'vegtrafikkloven',
      'forskrift om kjøretøy',
      'forskrift om forskrift om selvkjørende kjøretøy',
    ],
    norwegianTerms: [
      'selvkjørende kjøretøy',
      'veitrafikktrygghet',
      'typegodkjenning',
      'ansvarsforhold',
      'nasjonal sikkerhetsstandard',
    ],
    englishTerms: ['type approval'],
  },
  sykelønn: {
    lawTitles: [
      'arbeidsmiljøloven',
      'lov om folketrygdende ydelser',
      'forskrift om sykelønn',
    ],
    norwegianTerms: [
      'sykelønn',
      'sykefravær',
      'arbeidsmiljølov',
      'sosialforsikringsloven',
      'arbeidstakeroppgjør',
    ],
    englishTerms: ['sick pay'],
  },
  'aldersgrense sosiale medier': {
    lawTitles: [
      'barneloven',
      'personopplysningsloven',
      'medietilsynets retningslinjer',
      'lov om elektronisk kommunikasjon',
    ],
    norwegianTerms: [
      'aldersgrense sosiale medier',
      'personvern barn og unge',
      'beskyttelse av mindreårige',
      'digitalt ansvar',
      'mediebruk i skolen',
    ],
    englishTerms: ['social media age limit'],
  },
  'vindkraft konsesjon': {
    lawTitles: [
      'energiloven',
      'havenergilovet',
      'plan- og bygningsloven',
      'lov om fremme av fornybar energi',
    ],
    norwegianTerms: [
      'havvind konsesjon',
      'kraftproduksjonslisens',
      'energilovgivning',
      'konsekvensutredning',
      'arealplanlegging energi',
    ],
    englishTerms: ['offshore wind consent'],
  },
};