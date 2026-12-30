#!/usr/bin/env node
/**
 * Sletter Formbricks-enkeltresponser eldre enn 12 måneder (management API).
 * Kjør som planlagt jobb — aldri logg FORMBRICKS_API_KEY.
 *
 *   node scripts/formbricks/purge-responses-older-than-12m.mjs --dry-run
 */
const dryRun = process.argv.includes('--dry-run');
const appUrl = (process.env.FORMBRICKS_APP_URL || 'https://svar.heyklever.app').replace(/\/+$/, '');
const apiKey = process.env.FORMBRICKS_API_KEY?.trim();
const twelveMonthsMs = 365 * 24 * 60 * 60 * 1000;
const cutoff = Date.now() - twelveMonthsMs;

if (!apiKey) {
  console.error('Mangler FORMBRICKS_API_KEY.');
  process.exit(1);
}

async function management(pathname, { method = 'GET' } = {}) {
  const res = await fetch(`${appUrl}${pathname}`, {
    method,
    headers: { 'x-api-key': apiKey, Accept: 'application/json' },
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${pathname}: ${text.slice(0, 200)}`);
  }
  return text ? JSON.parse(text) : null;
}

async function listSurveys() {
  const json = await management('/api/v1/management/surveys?limit=250');
  const rows = json?.data ?? json;
  return Array.isArray(rows) ? rows : [];
}

async function listResponses(surveyId, skip = 0) {
  const json = await management(
    `/api/v1/management/responses?surveyId=${encodeURIComponent(surveyId)}&limit=100&skip=${skip}`,
  );
  const rows = json?.data ?? json;
  return Array.isArray(rows) ? rows : [];
}

async function deleteResponse(responseId) {
  if (dryRun) return;
  await management(`/api/v1/management/responses/${encodeURIComponent(responseId)}`, {
    method: 'DELETE',
  });
}

async function main() {
  const surveys = await listSurveys();
  let deleted = 0;
  let scanned = 0;

  for (const survey of surveys) {
    if (!survey?.id || !survey?.name?.startsWith('FM fase 1')) continue;
    let skip = 0;
    for (;;) {
      const page = await listResponses(survey.id, skip);
      if (!page.length) break;
      for (const row of page) {
        scanned += 1;
        const created =
          typeof row.createdAt === 'string' ? Date.parse(row.createdAt) : Number(row.createdAt);
        if (!Number.isFinite(created) || created >= cutoff) continue;
        await deleteResponse(row.id);
        deleted += 1;
      }
      if (page.length < 100) break;
      skip += 100;
    }
  }

  console.log(
    dryRun
      ? `[dry-run] Ville slette ${deleted} av ${scanned} skannede svar eldre enn 12 måneder.`
      : `Slettet ${deleted} svar (skannet ${scanned}).`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});