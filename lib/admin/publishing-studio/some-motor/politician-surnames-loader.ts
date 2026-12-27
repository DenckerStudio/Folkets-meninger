import { getRepresentanter } from '@/lib/stortinget';
import { SOME_MOTOR_POLITICIAN_SURNAME_SET } from '@/lib/admin/publishing-studio/some-motor/politician-surnames';

export async function loadSomeMotorPoliticianSurnameSet(): Promise<ReadonlySet<string>> {
  const set = new Set(SOME_MOTOR_POLITICIAN_SURNAME_SET);
  try {
    const reps = await getRepresentanter();
    for (const rep of reps) {
      const etternavn = rep.etternavn?.trim();
      if (etternavn && etternavn.length >= 3) {
        set.add(etternavn.toLowerCase());
      }
      const fornavn = rep.fornavn?.trim();
      if (fornavn && fornavn.length >= 3 && /^[A-ZÆØÅ]/.test(fornavn)) {
        set.add(fornavn.toLowerCase());
      }
    }
  } catch {
    // behold statisk liste
  }
  return set;
}