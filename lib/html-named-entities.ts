/** Vanlige navngitte HTML-entiteter utover nbsp og nordiske bokstaver. */
const NAMED_HTML_ENTITIES: Record<string, string> = {
  ndash: '\u2013',
  mdash: '\u2014',
  nbsp: ' ',
  hellip: '\u2026',
  laquo: '\u00AB',
  raquo: '\u00BB',
  larr: '\u2190',
  rarr: '\u2192',
  lsaquo: '\u2039',
  rsaquo: '\u203A',
  copy: '\u00A9',
  reg: '\u00AE',
  trade: '\u2122',
  times: '\u00D7',
  divide: '\u00F7',
  middot: '\u00B7',
  bull: '\u2022',
  euro: '\u20AC',
  pound: '\u00A3',
  sect: '\u00A7',
  para: '\u00B6',
  eacute: '\u00E9',
  egrave: '\u00E8',
  ecirc: '\u00EA',
  agrave: '\u00E0',
  aacute: '\u00E1',
  acirc: '\u00E2',
  uuml: '\u00FC',
  oslash: '\u00F8',
  aring: '\u00E5',
  aelig: '\u00E6',
};

export function decodeNamedHtmlEntities(text: string): string {
  return text.replace(/&([a-z][a-z0-9]{1,31});/gi, (full, name: string) => {
    const decoded = NAMED_HTML_ENTITIES[name.toLowerCase()];
    return decoded !== undefined ? decoded : full;
  });
}