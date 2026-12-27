#!/usr/bin/env node
/**
 * Skriv GOTRUE_MAILER_*-utkast for Coolify (HTML fra supabase/templates/auth).
 * Ingen hemmeligheter — bare emne + malinnhold.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const templates = [
  ['confirmation', 'CONFIRMATION'],
  ['magic_link', 'MAGIC_LINK'],
  ['recovery', 'RECOVERY'],
  ['email_change', 'EMAIL_CHANGE'],
  ['reauthentication', 'REAUTHENTICATION'],
];

/** @type {Record<string, string>} */
const subjects = {
  confirmation: 'Din bekreftelseskode til Folkets Meninger',
  magic_link: 'Din innloggingskode til Folkets Meninger',
  recovery: 'Din kode for å tilbakestille passord — Folkets Meninger',
  email_change: 'Bekreft ny e-postadresse — Folkets Meninger',
  reauthentication: 'Din bekreftelseskode til Folkets Meninger',
};

for (const [fileId, envSuffix] of templates) {
  const html = fs
    .readFileSync(path.join(root, 'supabase/templates/auth', `${fileId}.html`), 'utf8')
    .trim();
  console.log(`# --- ${fileId} ---`);
  console.log(`GOTRUE_MAILER_SUBJECTS_${envSuffix}=${JSON.stringify(subjects[fileId])}`);
  console.log(`GOTRUE_MAILER_TEMPLATES_${envSuffix}=${JSON.stringify(html)}`);
  console.log('');
}