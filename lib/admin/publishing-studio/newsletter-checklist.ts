import { PUBLIC_APP_URL } from '@/lib/routes';

export type NewsletterDraftItem = {
  id: string;
  kind: 'blog' | 'sak' | 'custom';
  title: string;
  url: string;
  teaser?: string | null;
  eventDate?: string | null;
};

export type ChecklistSeverity = 'pass' | 'warn' | 'fail';

export type NewsletterChecklistItem = {
  id: string;
  label: string;
  severity: ChecklistSeverity;
  detail: string;
};

const URL_RE = /https?:\/\/[^\s<>"')]+/gi;

const NB_MONTHS =
  /(mandag|tirsdag|onsdag|torsdag|fredag|lørdag|søndag|\d{1,2}\.\s*(januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember)|\d{4}-\d{2}-\d{2})/i;

const EN_MONTHS =
  /\b(january|february|march|april|may|june|july|august|september|october|november|december)\b/i;

const NB_HINTS = /\b(og|eller|for|med|til|fra|dette|denne|vårt|vår|folkets|meninger|avstemning|stortinget)\b/i;

function collectUrls(parts: string[]): string[] {
  const urls: string[] = [];
  for (const part of parts) {
    for (const match of part.matchAll(URL_RE)) {
      urls.push(match[0].replace(/[.,;:!?)]+$/, ''));
    }
  }
  return urls;
}

function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function usesFmDomain(url: string): boolean {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const fmHost = new URL(PUBLIC_APP_URL).hostname.toLowerCase();
    return host === fmHost || host.endsWith('.folkets-meninger.no');
  } catch {
    return false;
  }
}

export function runNewsletterPreflightChecklist(input: {
  subject: string;
  preheader: string;
  introText: string;
  items: NewsletterDraftItem[];
}): NewsletterChecklistItem[] {
  const checklist: NewsletterChecklistItem[] = [];
  const subject = input.subject.trim();
  const preheader = input.preheader.trim();

  if (subject.length < 4) {
    checklist.push({
      id: 'subject',
      label: 'Emnefelt',
      severity: 'fail',
      detail: 'Skriv en tydelig emnelinje (minst 4 tegn).',
    });
  } else if (subject.length > 90) {
    checklist.push({
      id: 'subject',
      label: 'Emnefelt',
      severity: 'warn',
      detail: 'Emnelinjen er lang — mange innbokser klipper etter ca. 60–70 tegn.',
    });
  } else {
    checklist.push({
      id: 'subject',
      label: 'Emnefelt',
      severity: 'pass',
      detail: 'Emnelinjen har passende lengde.',
    });
  }

  if (preheader.length > 120) {
    checklist.push({
      id: 'preheader',
      label: 'Forhåndstekst',
      severity: 'warn',
      detail: 'Forhåndsteksten bør være under ca. 120 tegn.',
    });
  } else {
    checklist.push({
      id: 'preheader',
      label: 'Forhåndstekst',
      severity: 'pass',
      detail: preheader ? 'Forhåndstekst er satt.' : 'Valgfri forhåndstekst — kan stå tom.',
    });
  }

  const itemUrls = input.items.map((item) => item.url.trim()).filter(Boolean);
  const inlineUrls = collectUrls([input.introText, ...input.items.map((i) => i.teaser ?? '')]);
  const allUrls = [...itemUrls, ...inlineUrls];
  const broken = allUrls.filter((url) => !isValidHttpUrl(url));
  if (broken.length > 0) {
    checklist.push({
      id: 'links',
      label: 'Lenker',
      severity: 'fail',
      detail: `${broken.length} lenke(r) ser ugyldige ut — rett før utkastet godkjennes.`,
    });
  } else if (allUrls.some((url) => !url.startsWith('https://'))) {
    checklist.push({
      id: 'links',
      label: 'Lenker',
      severity: 'warn',
      detail: 'Minst én lenke bruker http — vurder https før utsending.',
    });
  } else {
    checklist.push({
      id: 'links',
      label: 'Lenker',
      severity: allUrls.length > 0 ? 'pass' : 'warn',
      detail:
        allUrls.length > 0
          ? 'Alle lenker har gyldig format (studioet sender ingen test-e-post).'
          : 'Ingen lenker ennå — legg til minst én sak eller artikkel.',
    });
  }

  const offDomain = itemUrls.filter((url) => isValidHttpUrl(url) && !usesFmDomain(url));
  checklist.push({
    id: 'fm-links',
    label: 'Folkets Meninger-lenker',
    severity: offDomain.length > 0 ? 'warn' : 'pass',
    detail:
      offDomain.length > 0
        ? 'Noen lenker peker utenfor folkets-meninger.no — dobbeltsjekk at det er meningen.'
        : 'Artikkellenker peker til Folkets Meninger.',
  });

  const dateSources = [
    input.introText,
    ...input.items.map((item) => `${item.title} ${item.eventDate ?? ''} ${item.teaser ?? ''}`),
  ];
  const combinedDates = dateSources.join('\n');
  if (EN_MONTHS.test(combinedDates) && !NB_MONTHS.test(combinedDates)) {
    checklist.push({
      id: 'dates',
      label: 'Datoer',
      severity: 'warn',
      detail: 'Teksten inneholder engelske månedsnavn — bruk norske datoer der det er mulig.',
    });
  } else if (NB_MONTHS.test(combinedDates)) {
    checklist.push({
      id: 'dates',
      label: 'Datoer',
      severity: 'pass',
      detail: 'Datoer ser ut til å være på norsk format.',
    });
  } else {
    checklist.push({
      id: 'dates',
      label: 'Datoer',
      severity: 'pass',
      detail: 'Ingen eksplisitte datoer å verifisere.',
    });
  }

  const languageBlob = [subject, preheader, input.introText, ...input.items.map((i) => i.title)]
    .join(' ')
    .toLowerCase();
  const hasNorwegianChars = /[æøå]/.test(languageBlob);
  const hasNbHints = NB_HINTS.test(languageBlob);
  if (!hasNorwegianChars && !hasNbHints && languageBlob.trim().length > 40) {
    checklist.push({
      id: 'language',
      label: 'Bokmål',
      severity: 'warn',
      detail: 'Teksten ser lite norsk ut — les gjennom før manuell utsending.',
    });
  } else {
    checklist.push({
      id: 'language',
      label: 'Bokmål',
      severity: 'pass',
      detail: 'Teksten ser ut til å være på bokmål.',
    });
  }

  if (input.items.length === 0) {
    checklist.push({
      id: 'items',
      label: 'Innhold',
      severity: 'warn',
      detail: 'Legg til minst én sak eller artikkel i utgaven.',
    });
  } else {
    checklist.push({
      id: 'items',
      label: 'Innhold',
      severity: 'pass',
      detail: `${input.items.length} element(er) i utgaven.`,
    });
  }

  return checklist;
}

export function checklistHasBlockingFails(items: NewsletterChecklistItem[]): boolean {
  return items.some((item) => item.severity === 'fail');
}