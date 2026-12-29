import type { LegalSearchHints } from '@/lib/admin/research/sakssok/local-ai';

/** Ekte hint fra gemma4:12b-it-qat (REVIEW6, head 5953aca8). */
export const REVIEW6_LEGAL_HINTS: Record<string, LegalSearchHints> = {
  'Tesla FSD godkjenning i Norge': {
    lawTitles: [
      'vegtrafikkloven',
      'lov om utprøving av selvkjørende kjøretøy',
      'forskrift om teknisk godkjenning av kjøretøy',
    ],
    norwegianTerms: [
      'førerett',
      'typegodkjenning',
      'veitrafikksikkerhet',
      'selvkjørende kjøretøy',
      'veitrafikkloven',
    ],
    englishTerms: [],
  },
  sykelønn: {
    lawTitles: ['lov om folketrygden til sinnet', 'arbeidsmiljøloven'],
    norwegianTerms: [
      'sykepenger',
      'folketrygd',
      's sykefordel',
      'arbeidsavklaringspresentasjon',
    ],
    englishTerms: [],
  },
  'aldersgrense sosiale medier': {
    lawTitles: [
      'personopplysningsloven',
      'lov om elektronisk kommunikasjon',
      'barnelovens bestemmelser om barns interesser',
    ],
    norwegianTerms: [
      'alder og sosiale medier',
      'barns rettigheter',
      'personvern for barn',
      'beskyttelse av mindreårige',
      'digital dømmekraft',
    ],
    englishTerms: [],
  },
  'grunnloven ytringsfrihet': {
    lawTitles: ['grunnloven'],
    norwegianTerms: ['ytringsfrihet', 'meningsytring', 'trykkefrihet'],
    englishTerms: [],
  },
  'vindkraft konsesjon': {
    lawTitles: [
      'energiloven',
      'plan- og bygningsloven',
      'forskrift om konsekvensutredning',
    ],
    norwegianTerms: [
      'vindkraftkonsesjon',
      'konsekvensutredning',
      'energilov',
      'arealnøytralitet',
      'konsesjonsvilkår',
    ],
    englishTerms: [],
  },
};