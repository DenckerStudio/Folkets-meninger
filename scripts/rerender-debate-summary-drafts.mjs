#!/usr/bin/env node
/**
 * Re-render upubliserte debattutkast med gjeldende mal.
 * Kjør med FM_ADMIN_COOKIE eller tilsvarende admin-session — typisk via
 * `POST /api/admin/research/debate-summary-drafts/rerender` med `{ "dry_run": true }`.
 *
 * Denne filen dokumenterer standardkallet; selve logikken ligger i
 * lib/research/debate-summaries/rerender-unpublished-drafts.ts.
 */
console.log(
  [
    'Bruk admin-API:',
    'POST /api/admin/research/debate-summary-drafts/rerender',
    'Body default: { "dry_run": true }',
    'Sett "dry_run": false for å skrive endringer (kun upubliserte utkast).',
  ].join('\n'),
);