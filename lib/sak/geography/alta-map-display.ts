export const ALTA_CASE = {
  id: '86699',
  // Exact official detail.tittel, not the separate shorter korttittel.
  title: 'Representantforslag fra stortingsrepresentantene Helge André Njåstad og Bengt Rune Strifeldt om å legge forholdene til rette for at Alta kommune og innbyggerne i Alta kan velge fylkestilhørighet',
  source: 'https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=86699',
  boundaryUrl: 'https://api.kartverket.no/kommuneinfo/v1/kommuner/5601/omrade',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  retrieved: '2. januar 2027',
  reviewUntil: Date.parse('2027-04-01T00:00:00Z'),
} as const;

export const ALTA_ZOOM_LEVELS = [1, 1.5, 2] as const;
export type AltaOverviewMap = {
  mainlandPath: string;
  altaPath: string;
  marker: { x: number; y: number };
  detailViewBoxes: readonly [string, string, string];
};
export const NORWAY_VIEW_BOX = '0 0 400 440';
export const NORWAY_SOURCE = 'https://kartkatalog.geonorge.no/no/metadata/c777d53d-8916-4d9d-bae4-6d5140e0c569';
