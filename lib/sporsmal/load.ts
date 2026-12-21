import { getSporsmalListe, type SporsmalType } from '@/lib/stortinget';
import type { StortingetSporsmal } from '@/lib/stortinget-sporsmal';
import {
  isStortingetSporsmalDbPopulated,
  loadSporsmalListeFromDb,
} from '@/lib/stortinget-sporsmal/db-read';

export type SporsmalLoadResult = {
  ok: boolean;
  items: StortingetSporsmal[];
};

async function loadSporsmalListeLive(args: {
  type: SporsmalType;
  sesjonId: string;
  status?: string;
}): Promise<SporsmalLoadResult> {
  const { stortingetUrl } = await import('@/lib/stortinget-utils');
  const { sesjonId, type, status } = args;
  try {
    const url = stortingetUrl(`/eksport/${type}`, {
      sesjonid: sesjonId,
      status,
      format: 'json',
    });
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) {
      return { ok: false, items: [] };
    }
    const data = (await res.json()) as { sporsmal_liste?: unknown[] };
    return { ok: true, items: (data.sporsmal_liste ?? []) as StortingetSporsmal[] };
  } catch (error) {
    console.error(`Error fetching spørsmål (${type}):`, error);
    return { ok: false, items: [] };
  }
}

export async function loadSporsmalListe(args: {
  type: SporsmalType;
  sesjonId: string;
  status?: string;
}): Promise<SporsmalLoadResult> {
  if (await isStortingetSporsmalDbPopulated()) {
    const fromDb = await loadSporsmalListeFromDb(args);
    if (fromDb) {
      return { ok: true, items: fromDb };
    }
  }

  try {
    const items = await getSporsmalListe({
      type: args.type,
      sesjonId: args.sesjonId,
      status: args.status,
      nextRevalidateSeconds: 3600,
    });
    return { ok: true, items: items as StortingetSporsmal[] };
  } catch {
    return loadSporsmalListeLive(args);
  }
}