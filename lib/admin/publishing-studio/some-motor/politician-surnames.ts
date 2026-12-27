/**
 * Etternavn på kjente politikere for faktasjekk når teksten nevner kun etternavn.
 */
const RAW_SURNAMES = [
  'Støre',
  'Solberg',
  'Gahr',
  'Høie',
  'Asheim',
  'Vedum',
  'Listhaug',
  'Tybring-Gjedde',
  'Mæland',
  'Slagsvold',
  'Eide',
  'Haraldsson',
  'Raja',
  'Thorsen',
] as const;

export const SOME_MOTOR_KNOWN_POLITICIAN_SURNAMES: readonly string[] = RAW_SURNAMES;

export const SOME_MOTOR_POLITICIAN_SURNAME_SET: ReadonlySet<string> = new Set(
  RAW_SURNAMES.map((s) => s.toLowerCase()),
);