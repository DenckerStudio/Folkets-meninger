import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mapStortingetSporsmalDbRow } from '@/lib/stortinget-sporsmal/db-map';
import type { StortingetSporsmalDbRow } from '@/lib/stortinget-sporsmal/db-types';
import { getSporsmalQuestionBody } from '@/lib/stortinget-sporsmal';

const loadSrc = readFileSync(join(process.cwd(), 'lib/sporsmal/load.ts'), 'utf8');
const dbReadSrc = readFileSync(join(process.cwd(), 'lib/stortinget-sporsmal/db-read.ts'), 'utf8');

assert.match(loadSrc, /isStortingetSporsmalDbPopulated/);
assert.match(loadSrc, /loadSporsmalListeFromDb/);
assert.match(dbReadSrc, /if \(rows\.length === 0\) return null/);

const row: StortingetSporsmalDbRow = {
  id: 99,
  legacy_id: 12,
  sesjon_id: '2025-2026',
  sporsmal_type: 'skriftlig',
  status: '1',
  title: 'Kort',
  question_text: 'Lang spørsmålstekst uten kapping i databasen.',
  begrunnelse: null,
  answer_text: 'Svar',
  followups: [],
  referat_id: null,
  sporsmal_fra_id: 'X',
  sporsmal_fra_navn: 'Kari Nordmann',
  sporsmal_fra_parti: 'H',
  sporsmal_til_id: null,
  sporsmal_til_navn: null,
  besvart_av_id: null,
  besvart_av_navn: null,
  besvart_av_tittel: null,
  datert_dato: '2026-01-01T00:00:00+00:00',
  besvart_dato: '2026-02-01T00:00:00+00:00',
  emner: [{ navn: 'Helse og omsorg' }],
  related_issue_ids: [],
  synced_at: '2026-12-21T00:00:00+00:00',
  updated_at: '2026-12-21T00:00:00+00:00',
};

const mapped = mapStortingetSporsmalDbRow(row);
assert.equal(getSporsmalQuestionBody(mapped), row.question_text);

console.log('lib/stortinget-sporsmal/db-fallback.test.ts ok');