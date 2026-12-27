#!/usr/bin/env node
/**
 * Utkast til GOTRUE_MAILER_* for Coolify auth (GoTrue v2.186.0).
 *
 * Templates must be absolute http(s) URLs. GoTrue GET-fetches the HTML body;
 * inline HTML is ignored. fm-web serves files at /gotrue-mailer-templates/<id>.html
 * after deploy to main.
 *
 * Usage:
 *   node scripts/print-gotrue-mailer-env.mjs [templateBaseUrl]
 *
 * templateBaseUrl: full origin GoTrue can reach (prefer Docker internal fm-web).
 *   Example: http://fm-web:3000  or  https://www.folkets-meninger.no
 */
const baseArg = process.argv[2]?.trim();
const templateBase =
  baseArg ||
  process.env.GOTRUE_FM_WEB_TEMPLATE_BASE_URL?.trim() ||
  'http://fm-web:3000';

const base = templateBase.replace(/\/+$/, '');

const templates = [
  ['confirmation', 'CONFIRMATION'],
  ['magic_link', 'MAGIC_LINK'],
  ['recovery', 'RECOVERY'],
  ['email_change', 'EMAIL_CHANGE'],
];

/** @type {Record<string, string>} */
const subjects = {
  confirmation: 'Din bekreftelseskode til Folkets Meninger',
  magic_link: 'Din innloggingskode til Folkets Meninger',
  recovery: 'Din kode for å tilbakestille passord — Folkets Meninger',
  email_change: 'Bekreft ny e-postadresse — Folkets Meninger',
  reauthentication: 'Din bekreftelseskode til Folkets Meninger',
};

console.log(`# GoTrue v2.186.0 — set on supabase-folkets auth service, then restart auth.`);
console.log(`# Template base (must start with http:// or https://): ${base}`);
console.log(`# Subjects below; templates are URLs served by fm-web.\n`);

for (const [fileId, envSuffix] of templates) {
  const url = `${base}/gotrue-mailer-templates/${fileId}.html`;
  console.log(`GOTRUE_MAILER_SUBJECTS_${envSuffix}=${JSON.stringify(subjects[fileId])}`);
  console.log(`GOTRUE_MAILER_TEMPLATES_${envSuffix}=${JSON.stringify(url)}`);
  console.log('');
}

console.log(`# Optional — not wired in live compose today (no app flow uses reauthentication):`);
console.log(
  `GOTRUE_MAILER_SUBJECTS_REAUTHENTICATION=${JSON.stringify(subjects.reauthentication)}`,
);
console.log(
  `GOTRUE_MAILER_TEMPLATES_REAUTHENTICATION=${JSON.stringify(`${base}/gotrue-mailer-templates/reauthentication.html`)}`,
);
console.log('');

console.log('# Rollback: clear each GOTRUE_MAILER_TEMPLATES_* value (empty) and restart auth — built-in English defaults return.');