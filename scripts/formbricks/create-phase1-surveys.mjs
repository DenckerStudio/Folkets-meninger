#!/usr/bin/env node
/**
 * Oppretter/oppdaterer Formbricks handlingsklasser og fase-1-undersøkelser (utkast).
 * Idempotent: slår opp på key/navn før create. Persisterer manifest inkrementelt.
 *
 *   node scripts/formbricks/create-phase1-surveys.mjs
 *   node scripts/formbricks/create-phase1-surveys.mjs --close-enps
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const specPath = path.join(root, 'scripts/formbricks/phase1-surveys.json');
const manifestPath = path.join(root, 'lib/formbricks/phase1-deployed.manifest.json');

const closeEnps = process.argv.includes('--close-enps');
const forceUpdate = process.argv.includes('--update');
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

function localId() {
  return randomBytes(12).toString('hex').slice(0, 24);
}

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

function surveyPresentationFields() {
  return {
    recontactDays: 14,
    displayOption: 'displayOnce',
    displayLimit: 1,
    delay: 0,
    languages: [
      {
        default: true,
        enabled: true,
        language: { code: 'no', alias: 'nb', label: { default: 'Norsk bokmål' } },
      },
    ],
  };
}

function surveyButtonLabels() {
  return {
    confirmButtonLabel: { default: 'Neste' },
    backButtonLabel: { default: 'Tilbake' },
    finishButtonLabel: { default: 'Ferdig' },
    requiredLabel: { default: 'Påkrevd' },
  };
}

function buildQuestion(q) {
  const id = localId();
  if (q.type === 'openText') {
    return {
      id,
      type: 'openText',
      headline: { default: q.headline },
      required: q.required === true,
      placeholder: { default: q.placeholder || '' },
      subheader: { default: '' },
      inputType: 'text',
      buttonLabel: { default: 'Neste' },
    };
  }
  const choiceIds = (q.choices || []).map(() => localId());
  return {
    id,
    type: q.type,
    headline: { default: q.headline },
    required: q.required !== false,
    choices: (q.choices || []).map((label, index) => ({
      id: choiceIds[index],
      label: { default: label },
    })),
    buttonLabel: { default: 'Neste' },
  };
}

async function listActionClasses() {
  const data = await management(`/api/v1/management/action-classes?limit=200`);
  return Array.isArray(data) ? data : [];
}

async function resolveActionClass(code, description) {
  const existing = (await listActionClasses()).find(
    (row) => row?.key === code || row?.name === code,
  );
  if (existing?.id) return existing;

  try {
    return await management('/api/v1/management/action-classes', {
      method: 'POST',
      body: {
        name: code,
        description: description || code,
        type: 'code',
        workspaceId,
        key: code,
      },
    });
  } catch (error) {
    const again = (await listActionClasses()).find((row) => row?.key === code || row?.name === code);
    if (again?.id) return again;
    throw error;
  }
}

function triggerFromActionClass(actionClass) {
  return {
    actionClass: {
      id: actionClass.id,
      name: actionClass.name,
      key: actionClass.key ?? actionClass.name,
      type: actionClass.type ?? 'code',
      workspaceId: actionClass.workspaceId ?? workspaceId,
      description: actionClass.description ?? '',
    },
    enabled: true,
  };
}

async function listSurveys() {
  const data = await management('/api/v1/management/surveys?limit=250');
  return Array.isArray(data) ? data : [];
}

async function findSurveyByName(name) {
  return (await listSurveys()).find((row) => row?.name === name) ?? null;
}

function buildSurveyBody(def, actionClassForTrigger) {
  const questions = def.questions.map((q) => {
    const built = buildQuestion(q);
    return { key: q.id, built };
  });
  const endingId = localId();
  const body = {
    name: def.name,
    status: def.status || 'draft',
    type: def.type === 'link' ? 'link' : 'app',
    workspaceId,
    ...surveyButtonLabels(),
    ...surveyPresentationFields(),
    questions: questions.map((row) => row.built),
    endings: [
      {
        id: endingId,
        type: 'endScreen',
        headline: { default: 'Takk for tilbakemeldingen!' },
        subheader: { default: 'Svaret hjelper oss å forbedre Folkets Meninger.' },
        buttonLabel: { default: 'Lukk' },
      },
    ],
    welcomeCard: { enabled: false },
    hiddenFields: { enabled: false, fieldIds: [] },
    triggers: [],
    singleUse: { enabled: true, isEncrypted: true },
  };

  if (def.trigger?.action && actionClassForTrigger) {
    body.triggers = [triggerFromActionClass(actionClassForTrigger)];
  }

  const questionMap = {};
  for (const row of questions) {
    questionMap[row.key] = row.built.id;
  }
  return { body, questionMap };
}

function mapQuestionsFromExisting(survey, def) {
  const map = {};
  const rows = Array.isArray(survey?.questions) ? survey.questions : [];
  def.questions.forEach((q, index) => {
    const id = rows[index]?.id;
    if (typeof id === 'string') map[q.id] = id;
  });
  return map;
}

async function upsertSurvey(def, actionClassForTrigger) {
  const existing = await findSurveyByName(def.name);

  if (existing?.id && !forceUpdate) {
    const full = await management(`/api/v1/management/surveys/${encodeURIComponent(existing.id)}`);
    console.log(`Hopper over eksisterende undersøkelse (bruk --update for å overskrive): ${def.name}`);
    return {
      surveyId: existing.id,
      questions: mapQuestionsFromExisting(full, def),
      updated: false,
    };
  }

  const { body, questionMap } = buildSurveyBody(def, actionClassForTrigger);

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
  const list = await listSurveys();
  const target = list.find(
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

async function main() {
  const actionByCode = {};
  for (const action of spec.actions) {
    const row = await resolveActionClass(action.name, action.description);
    actionByCode[action.name] = row;
    console.log(`Handlingsklasse ok: ${action.name} (${row.id})`);
  }

  const firstAction = actionByCode[spec.surveys.firstVotePopup.trigger?.action];
  const first = await upsertSurvey(spec.surveys.firstVotePopup, firstAction);
  console.log(`${first.updated ? 'Oppdatert' : 'Opprettet'} firstVotePopup`, first.surveyId);
  writeManifest({ firstVotePopup: { surveyId: first.surveyId } });

  const blog = await upsertSurvey(spec.surveys.blogInline, null);
  console.log(`${blog.updated ? 'Oppdatert' : 'Opprettet'} blogInline`, blog.surveyId);
  writeManifest({
    blogInline: {
      surveyId: blog.surveyId,
      questions: blog.questions,
    },
  });

  const search = await upsertSurvey(spec.surveys.searchInline, null);
  console.log(`${search.updated ? 'Oppdatert' : 'Opprettet'} searchInline`, search.surveyId);
  writeManifest({
    searchInline: {
      surveyId: search.surveyId,
      questions: search.questions,
    },
  });

  if (closeEnps) {
    await closeEnpsSurvey(spec.optionalCloseEnpsSurveyName || 'eNPS');
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});