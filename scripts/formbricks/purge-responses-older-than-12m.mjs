#!/usr/bin/env node
/**
 * Sletter Formbricks-enkeltresponser eldre enn 12 måneder (management API).
 * Paginerer alltid skip=0 etter sletting.
 *
 *   node scripts/formbricks/purge-responses-older-than-12m.mjs --dry-run
 */
import { PAGE_SIZE } from './lib/purge-old-responses-core.mjs';

const dryRun = process.argv.includes('--dry-run');
const appUrl = (process.env.FORMBRICKS_APP_URL || 'https://svar.heyklever.app').replace(/\/+$/, '');
const apiKey = process.env.FORMBRICKS_API_KEY?.trim();
const workspaceId =
  process.env.FORMBRICKS_WORKSPACE_ID?.trim() ||
  process.env.FORMBRICKS_ENVIRONMENT_ID?.trim();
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

function readRows(json) {
  const rows = json?.data ?? json;
  return Array.isArray(rows) ? rows : [];
}

function surveyInWorkspace(survey) {
  if (!workspaceId) return true;
  return !survey?.workspaceId || survey.workspaceId === workspaceId;
}

async function listSurveys() {
  return readRows(await management('/api/v1/management/surveys?limit=250'));
}

async function listResponsesFirstPage(surveyId) {
  return readRows(
    await management(
      `/api/v1/management/responses?surveyId=${encodeURIComponent(surveyId)}&limit=${PAGE_SIZE}&skip=0`,
    ),
  );
}

async function deleteResponse(responseId) {
  if (dryRun) return;
  await management(`/api/v1/management/responses/${encodeURIComponent(responseId)}`, {
    method: 'DELETE',
  });
}

function responseCreatedMs(row) {
  if (typeof row.createdAt === 'string') return Date.parse(row.createdAt);
  return Number(row.createdAt);
}

async function purgeSurvey(surveyId) {
  let deleted = 0;
  let scanned = 0;

  for (;;) {
    const page = await listResponsesFirstPage(surveyId);
    if (!page.length) break;

    let deletedThisPass = 0;
    for (const row of page) {
      scanned += 1;
      const created = responseCreatedMs(row);
      if (!Number.isFinite(created) || created >= cutoff) continue;
      await deleteResponse(row.id);
      deleted += 1;
      deletedThisPass += 1;
    }

    if (deletedThisPass === 0) break;
  }

  return { deleted, scanned };
}

async function main() {
  const surveys = await listSurveys();
  let deleted = 0;
  let scanned = 0;

  for (const survey of surveys) {
    if (!survey?.id || !survey?.name?.startsWith('FM fase 1')) continue;
    if (!surveyInWorkspace(survey)) continue;
    const result = await purgeSurvey(survey.id);
    deleted += result.deleted;
    scanned += result.scanned;
  }

  console.log(
    dryRun
      ? `[dry-run] Ville slette ${deleted} svar (skannet ${scanned}) eldre enn 12 måneder.`
      : `Slettet ${deleted} svar (skannet ${scanned}).`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});