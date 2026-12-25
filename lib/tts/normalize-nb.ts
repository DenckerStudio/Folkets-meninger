/**
 * Deterministisk uttale-normalisering for norsk Piper TTS (nb_NO-talesyntese-medium).
 * Bump {@link TTS_NB_NORMALIZE_VERSION} når regler endres, så cache-nøkler invalideres.
 */
export const TTS_NB_NORMALIZE_VERSION = 1;

/** Erstatter partiforkortelser med fulle navn (ordgrense-sikret). */
function expandPartyAbbreviations(text: string): string {
  let out = text;

  const partyPatterns: Array<{ pattern: RegExp; replace: string }> = [
    { pattern: /\bFrPs\b/gi, replace: 'Fremskrittspartiets' },
    { pattern: /\bFrP\b/gi, replace: 'Fremskrittspartiet' },
    { pattern: /\bSVs\b/g, replace: 'Sosialistisk Venstrepartis' },
    { pattern: /\bSV\b/g, replace: 'Sosialistisk Venstreparti' },
    { pattern: /\bMDGs\b/g, replace: 'Miljøpartiet De Grønnes' },
    { pattern: /\bMDG\b/g, replace: 'Miljøpartiet De Grønne' },
    { pattern: /\bKrFs\b/gi, replace: 'Kristelig Folkepartis' },
    { pattern: /\bKrF\b/gi, replace: 'Kristelig Folkeparti' },
    { pattern: /\bAps\b/g, replace: 'Arbeiderpartiets' },
    { pattern: /\bAp\b/g, replace: 'Arbeiderpartiet' },
    { pattern: /\bAPs\b/g, replace: 'Arbeiderpartiets' },
    { pattern: /\bAP\b/g, replace: 'Arbeiderpartiet' },
    { pattern: /\bSps\b/g, replace: 'Senterpartiets' },
    { pattern: /\bSp\b/g, replace: 'Senterpartiet' },
    { pattern: /\bSPs\b/g, replace: 'Senterpartiets' },
    { pattern: /\bSP\b/g, replace: 'Senterpartiet' },
    { pattern: /\bINP\b/g, replace: 'Industri- og Næringspartiet' },
  ];

  for (const { pattern, replace } of partyPatterns) {
    out = out.replace(pattern, replace);
  }

  out = out.replace(/\(([HVR])\)/g, (_match, letter: string) => {
    switch (letter) {
      case 'H':
        return '(Høyre)';
      case 'V':
        return '(Venstre)';
      case 'R':
        return '(Rødt)';
      default:
        return _match;
    }
  });

  return out;
}

/** Institusjoner og tekniske forkortelser → uttale vennlig norsk/ fonetisk. */
function expandInstitutionAbbreviations(text: string): string {
  const replacements: Array<[RegExp, string]> = [
    [/\bEØS\b/g, 'e ø ess'],
    [/\bEU\b/g, 'e u'],
    [/\bFN\b/g, 'eff enn'],
    [/\bSSB\b/g, 'ess ess be'],
    [/\bNRK\b/g, 'enn err kå'],
    [/\bFHI\b/g, 'eff hå i'],
    [/\bNVE\b/g, 'enn ve e'],
    [/\bPST\b/g, 'pe ess te'],
    [/\bNHO\b/g, 'enn hå o'],
    [/\bLO\b/g, 'ell o'],
    [/\bKS\b/g, 'kå ess'],
    [/\bUD\b/g, 'u de'],
    [/\bKI\b/g, 'kå i'],
    [/\bAI\b/g, 'a i'],
    [/\bTV\b/g, 'te ve'],
    [/\bIT\b/g, 'i te'],
    [/\bNAV\b/g, 'Nav'],
    [/\bNATO\b/gi, 'Nato'],
    [/\bNOK\b/g, 'kroner'],
  ];

  let out = text;
  for (const [pattern, replace] of replacements) {
    out = out.replace(pattern, replace);
  }
  return out;
}

function expandStortingAndLegalPhrases(text: string): string {
  let out = text;

  out = out.replace(/\bMeld\.\s*St\.?/gi, 'stortingsmelding');
  out = out.replace(/\bSt\.meld\.?/gi, 'stortingsmelding');

  out = out.replace(/\bProp\.\s*/gi, 'proposisjon ');
  out = out.replace(/\bInnst\.\s*/gi, 'innstilling ');
  out = out.replace(/\bDok\.\s*(\d+)/gi, 'dokument $1');

  out = out.replace(/§§/g, 'paragrafene');
  out = out.replace(/§/g, 'paragraf');

  const afterAbbr = String.raw`(?=\s|[,.;:!?)]|$)`;
  out = out.replace(new RegExp(String.raw`\b(\d+(?:[.,]\d+)?)\s*mrd\.${afterAbbr}`, 'gi'), '$1 milliarder');
  out = out.replace(new RegExp(String.raw`\b(\d+(?:[.,]\d+)?)\s*mill\.${afterAbbr}`, 'gi'), '$1 millioner');
  out = out.replace(new RegExp(String.raw`\bmrd\.${afterAbbr}`, 'gi'), 'milliarder');
  out = out.replace(new RegExp(String.raw`\bmill\.${afterAbbr}`, 'gi'), 'millioner');

  // kr foran eller etter tall (med eller uten punktum)
  out = out.replace(
    new RegExp(String.raw`\b(\d+(?:[.,\s]\d+)*)\s*kr\.?${afterAbbr}`, 'gi'),
    '$1 kroner',
  );
  out = out.replace(
    new RegExp(String.raw`\bkr\.?${afterAbbr}\s*(\d+(?:[.,\s]\d+)*)`, 'gi'),
    '$1 kroner',
  );

  out = out.replace(/(\d+(?:[.,]\d+)?)\s*%/g, '$1 prosent');
  out = out.replace(/%/g, 'prosent');

  return out;
}

function expandCommonAbbreviations(text: string): string {
  const map: Record<string, string> = {
    'f.eks.': 'for eksempel',
    'f.eks': 'for eksempel',
    'bl.a.': 'blant annet',
    'bl.a': 'blant annet',
    'dvs.': 'det vil si',
    'dvs': 'det vil si',
    'osv.': 'og så videre',
    'osv': 'og så videre',
    'ca.': 'cirka',
    'jf.': 'jamfør',
    'jf': 'jamfør',
    'pga.': 'på grunn av',
    'pga': 'på grunn av',
    'evt.': 'eventuelt',
    'evt': 'eventuelt',
    'inkl.': 'inkludert',
    'inkl': 'inkludert',
    'ekskl.': 'ekskludert',
    'ekskl': 'ekskludert',
    'nr.': 'nummer',
    'kl.': 'klokka',
    'mv.': 'med videre',
    'mv': 'med videre',
  };

  const tail = String.raw`(?=\s|[,.;:!?)\]]|$)`;
  let out = text;
  for (const [abbr, expanded] of Object.entries(map)) {
    const escaped = abbr.replace(/\./g, '\\.');
    const pattern = new RegExp(String.raw`\b${escaped}${tail}`, 'gi');
    out = out.replace(pattern, expanded);
  }
  return out;
}

function stripUrlsAndMarkdownArtifacts(text: string): string {
  let out = text;

  // Markdown-bilder og lenker: behold lesetekst der det finnes
  out = out.replace(/!\[([^\]]*)]\([^)]+\)/g, '$1');
  out = out.replace(/\[([^\]]+)]\([^)]+\)/g, '$1');

  out = out.replace(/https?:\/\/[^\s)>\]]+/gi, ' ');
  out = out.replace(/www\.[^\s)>\]]+/gi, ' ');

  out = out.replace(/[*_`#~]+/g, ' ');
  out = out.replace(/<\/?[^>]+>/g, ' ');

  return out;
}

function normalizePunctuationForSpeech(text: string): string {
  return text
    .replace(/[–—−]/g, ' – ')
    .replace(/[«»""„]/g, '"')
    .replace(/\s*([,.;:!?])/g, '$1')
    .replace(/([,.;:!?])(?=[^\s])/g, '$1 ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normaliserer klartekst for Piper talesyntese på norsk.
 */
export function normalizeNbForTts(raw: string): string {
  if (!raw.trim()) return '';

  let text = stripUrlsAndMarkdownArtifacts(raw);
  text = expandStortingAndLegalPhrases(text);
  text = expandPartyAbbreviations(text);
  text = expandInstitutionAbbreviations(text);
  text = expandCommonAbbreviations(text);
  text = normalizePunctuationForSpeech(text);

  return text;
}