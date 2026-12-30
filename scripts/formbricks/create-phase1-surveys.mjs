#!/usr/bin/env node
/**
 * Oppretter/oppdaterer Formbricks handlingsklasser og fase-1-undersøkelser (utkast).
 * Idempotent: slår opp på key/navn før create. Persisterer manifest inkrementelt.
 *
 *   node scripts/formbricks/create-phase1-surveys.mjs
 *   node scripts/formbricks/create-phase1-surveys.mjs --update
 *   node scripts/formbricks/create-phase1-surveys.mjs --dry-run
 *   node scripts/formbricks/create-phase1-surveys.mjs --close-enps
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { validateSurveyTrigger } from './lib/formbricks-62-validation.mjs';
import { resolveNbSurveyLanguageSettings } from './lib/language-resource.mjs';
import {
  buildSurveyBody,
  mapQuestionsFromExisting,
  surveyInWorkspace,
  triggerFromActionClass,
} from './lib/survey-body.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const specPath = path.join(root, 'scripts/formbricks/phase1-surveys.json');
const manifestPath = path.join(root, 'lib/formbricks/phase1-deployed.manifest.json');

const closeEnps = process.argv.includes('--close-enps');
const forceUpdate = process.argv.includes('--update');
const dryRun = process.argv.includes('--dry-run');
const appUrl = (process.env.FORMBRICKS_APP_URL || 'https://svar.heyklever.app').replace(/\/+$/, '');
const apiKey = process.env.FORMBRICKS_API_KEY?.trim();
const workspaceId =
  process.env.FORMBRICKS_WORKSPACE_ID?.trim() ||
  process.env.FORMBRICKS_ENVIRONMENT_ID?.trim() ||
  process.env.NEXT_PUBLIC_FORMBRICKS_WORKSPACE_ID?.trim() ||
  process.env.NEXT_PUBLIC_FORMBRICKS_ENVIRONMENT_ID?.trim();

if (!apiKey) {
  console.error('Mangler FORMBRICKS_API_KEY i miljøet.');
  process.exit(1);
}
if (!workspaceId) {
  console.error('Mangler FORMBRICKS_WORKSPACE_ID / FORMBRICKS_ENVIRONMENT_ID.');
  process.exit(1);
}

const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));

function defaultManifest() {
  return {
    blogInline: { surveyId: '', questions: { useful: '', balanced: '', missing: '' } },
    searchInline: { surveyId: '', questions: { found: '', problem: '' } },
    firstVotePopup: { surveyId: '' },
    actions: {
      firstPollVoted: 'first_poll_voted',
      bloggRead: 'blogg_read',
    },
  };
}

function readManifest() {
  if (!fs.existsSync(manifestPath)) return defaultManifest();
  try {
    return { ...defaultManifest(), ...JSON.parse(fs.readFileSync(manifestPath, 'utf8')) };
  } catch {
    return defaultManifest();
  }
}

function writeManifest(partial) {
  const next = { ...readManifest(), ...partial };
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  fs.writeFileSync(manifestPath, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`Manifest oppdatert: ${path.relative(root, manifestPath)}`);
}

async function management(pathname, { method = 'GET', body } = {}) {
  const res = await fetch(`${appUrl}${pathname}`, {
    method,
    headers: {
      'x-api-key': apiKey,
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }
  if (!res.ok) {
    const message =
      json && typeof json === 'object' && typeof json.message === 'string'
        ? json.message
        : text.slice(0, 240) || `HTTP ${res.status}`;
    throw new Error(`${method} ${pathname}: ${message}`);
  }
  return json?.data ?? json;
}

async function listActionClasses() {
  const data = await management(`/api/v1/management/action-classes?limit=200`);
  return (Array.isArray(data) ? data : []).filter((row) => surveyInWorkspace(row, workspaceId));
}

function normalizeActionClass(row) {
  if (!row || typeof row !== 'object') return row;
  if (row.type === 'code' && !('noCodeConfig' in row)) {
    return { ...row, noCodeConfig: null };
  }
  return row;
}

async function resolveActionClass(code, description) {
  const existing = (await listActionClasses()).find((row) => row?.key === code || row?.name === code);
  if (existing?.id) return normalizeActionClass(existing);

  if (dryRun) {
    return normalizeActionClass({
      id: 'dry-run-action',
      name: code,
      key: code,
      type: 'code',
      workspaceId,
      description: description || code,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      noCodeConfig: null,
    });
  }

  try {
    return normalizeActionClass(
      await management('/api/v1/management/action-classes', {
        method: 'POST',
        body: {
          name: code,
          description: description || code,
          type: 'code',
          workspaceId,
          key: code,
        },
      }),
    );
  } catch (error) {
    const again = (await listActionClasses()).find((row) => row?.key === code || row?.name === code);
    if (again?.id) return normalizeActionClass(again);
    throw error;
  }
}

async function listSurveys() {
  const data = await management('/api/v1/management/surveys?limit=250');
  return (Array.isArray(data) ? data : []).filter((row) => surveyInWorkspace(row, workspaceId));
}

async function findSurveyByName(name) {
  return (await listSurveys()).find((row) => row?.name === name) ?? null;
}

const UPDATABLE_SURVEY_STATUSES = new Set(['draft', 'paused']);

const TARGET_SURVEY_DEFS = () => [
  spec.surveys.firstVotePopup,
  spec.surveys.blogInline,
  spec.surveys.searchInline,
];

async function assertTargetSurveysWritableBeforeWrites() {
  for (const def of TARGET_SURVEY_DEFS()) {
    const existing = await findSurveyByName(def.name);
    if (!existing?.id) continue;
    const full = await management(`/api/v1/management/surveys/${encodeURIComponent(existing.id)}`);
    if (!UPDATABLE_SURVEY_STATUSES.has(full?.status)) {
      throw new Error(
        `Avbryter før første skriving: «${def.name}» har status «${full?.status}». Pause eller fullfør undersøkelsen før endring.`,
      );
    }
  }
}

async function upsertSurvey(def, actionClassForTrigger, languageSettings) {
  const existing = await findSurveyByName(def.name);
  const defWithWorkspace = { ...def, workspaceId };

  if (existing?.id && !forceUpdate) {
    const full = await management(`/api/v1/management/surveys/${encodeURIComponent(existing.id)}`);
    if (dryRun) {
      console.log(`[dry-run] Ville hoppe over: ${def.name} (bruk --update for å endre)`);
    } else {
      console.log(`Hopper over eksisterende undersøkelse (bruk --update): ${def.name}`);
    }
    return {
      surveyId: existing.id,
      questions: mapQuestionsFromExisting(full, def),
      updated: false,
      skipped: true,
    };
  }

  let existingFull = null;
  if (existing?.id) {
    existingFull = await management(`/api/v1/management/surveys/${encodeURIComponent(existing.id)}`);
    if (!UPDATABLE_SURVEY_STATUSES.has(existingFull?.status)) {
      throw new Error(
        `--update avslått: «${def.name}» har status ${existingFull?.status}. Pause eller fullfør manuelt først.`,
      );
    }
  }

  const { body, questionMap } = buildSurveyBody(defWithWorkspace, {
    actionClassForTrigger,
    existingSurvey: existingFull,
    languageSettings,
  });

  if (body.triggers?.[0]) {
    validateSurveyTrigger(body.triggers[0]);
  }

  if (dryRun) {
    const verb =
      existing?.id && forceUpdate ? 'Ville oppdatere' : existing?.id ? 'Ville hoppe over' : 'Ville opprette';
    console.log(`[dry-run] ${verb}: ${def.name} (status ${body.status})`);
    return {
      surveyId: existing?.id ?? 'dry-run-survey',
      questions: questionMap,
      updated: Boolean(existing?.id && forceUpdate),
      skipped: false,
    };
  }

  if (existing?.id && forceUpdate) {
    await management(`/api/v1/management/surveys/${encodeURIComponent(existing.id)}`, {
      method: 'PUT',
      body,
    });
    return { surveyId: existing.id, questions: questionMap, updated: true };
  }

  const created = await management('/api/v1/management/surveys', { method: 'POST', body });
  const surveyId = created?.id;
  if (!surveyId) throw new Error(`Mangler surveyId for ${def.name}`);
  return { surveyId, questions: questionMap, updated: false };
}

async function closeEnpsSurvey(name) {
  const target = (await listSurveys()).find(
    (row) => typeof row?.name === 'string' && row.name.toLowerCase().includes(name.toLowerCase()),
  );
  if (!target?.id) {
    console.warn(`Fant ingen undersøkelse å avslutte for «${name}».`);
    return;
  }
  await management(`/api/v1/management/surveys/${encodeURIComponent(target.id)}`, {
    method: 'PUT',
    body: { status: 'completed' },
  });
  console.log(`Avsluttet undersøkelse ${target.id} (${target.name}).`);
}

function surveyOutcomeVerb(result) {
  if (dryRun) {
    if (result.skipped) return 'Ville hoppe over';
    if (result.updated) return 'Ville oppdatere';
    return 'Ville opprette';
  }
  if (result.skipped) return 'Hopper over';
  if (result.updated) return 'Oppdatert';
  return 'Opprettet';
}

async function main() {
  if (forceUpdate) {
    await assertTargetSurveysWritableBeforeWrites();
  }

  const languageSettings = await resolveNbSurveyLanguageSettings(management, workspaceId);
  if (dryRun) {
    console.log('[dry-run] nb-språk fra eksisterende survey:', languageSettings?.[0]?.language?.id);
  }

  for (const action of spec.actions) {
    const row = await resolveActionClass(action.name, action.description);
    if (spec.surveys.firstVotePopup.trigger?.action === action.name) {
      const trigger = triggerFromActionClass(row);
      validateSurveyTrigger(trigger);
    }
    console.log(`Handlingsklasse ok: ${action.name} (${row.id})`);
  }

  const firstAction = await resolveActionClass(
    spec.surveys.firstVotePopup.trigger?.action,
    'first_poll_voted',
  );

  const first = await upsertSurvey(spec.surveys.firstVotePopup, firstAction, languageSettings);
  console.log(`${surveyOutcomeVerb(first)} firstVotePopup`, first.surveyId);
  if (!dryRun) {
    writeManifest({ firstVotePopup: { surveyId: first.surveyId } });
  }

  const blog = await upsertSurvey(spec.surveys.blogInline, null, languageSettings);
  console.log(`${surveyOutcomeVerb(blog)} blogInline`, blog.surveyId);
  if (!dryRun) {
    writeManifest({ blogInline: { surveyId: blog.surveyId, questions: blog.questions } });
  }

  const search = await upsertSurvey(spec.surveys.searchInline, null, languageSettings);
  console.log(`${surveyOutcomeVerb(search)} searchInline`, search.surveyId);
  if (!dryRun) {
    writeManifest({ searchInline: { surveyId: search.surveyId, questions: search.questions } });
  }

  if (closeEnps && !dryRun) {
    await closeEnpsSurvey(spec.optionalCloseEnpsSurveyName || 'eNPS');
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});