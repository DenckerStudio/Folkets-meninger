#!/usr/bin/env node
/**
 * Oppretter Formbricks handlingsklasser og fase-1-undersøkelser som utkast/paused.
 * Krever FORMBRICKS_API_KEY (logges aldri). Valgfritt: FORMBRICKS_APP_URL, FORMBRICKS_WORKSPACE_ID.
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
  };
}

async function ensureActionClass(code, description) {
  try {
    const created = await management('/api/v1/management/action-classes', {
      method: 'POST',
      body: {
        name: code,
        description: description || code,
        type: 'code',
        workspaceId,
        key: code,
      },
    });
    return created?.id ?? created;
  } catch (error) {
    if (String(error.message).includes('409') || String(error.message).includes('exists')) {
      return null;
    }
    throw error;
  }
}

async function createSurvey(def) {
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
    questions: questions.map((row) => row.built),
    endings: [
      {
        id: endingId,
        type: 'endScreen',
        headline: { default: 'Takk for tilbakemeldingen!' },
        subheader: { default: 'Svaret hjelper oss å forbedre Folkets Meninger.' },
      },
    ],
    welcomeCard: { enabled: false },
    hiddenFields: { enabled: false, fieldIds: [] },
    languages: [],
    triggers: [],
  };

  if (def.trigger?.action) {
    body.triggers = [
      {
        actionClass: { name: def.trigger.action },
        enabled: true,
      },
    ];
  }

  const created = await management('/api/v1/management/surveys', { method: 'POST', body });
  const surveyId = created?.id;
  if (!surveyId) throw new Error(`Mangler surveyId for ${def.name}`);

  const questionMap = {};
  for (const row of questions) {
    questionMap[row.key] = row.built.id;
  }
  return { surveyId, questions: questionMap };
}

async function closeEnpsSurvey(name) {
  const list = await management('/api/v1/management/surveys?limit=250');
  const rows = Array.isArray(list) ? list : list?.data ?? [];
  const target = rows.find((row) => typeof row?.name === 'string' && row.name.toLowerCase().includes(name.toLowerCase()));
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
  for (const action of spec.actions) {
    await ensureActionClass(action.name, action.description);
    console.log(`Handlingsklasse ok: ${action.name}`);
  }

  const manifest = {
    blogInline: { surveyId: '', questions: { useful: '', balanced: '', missing: '' } },
    searchInline: { surveyId: '', questions: { found: '', problem: '' } },
    actions: {
      firstPollVoted: 'first_poll_voted',
      bloggRead: 'blogg_read',
    },
  };

  const first = await createSurvey(spec.surveys.firstVotePopup);
  console.log('firstVotePopup', first.surveyId);

  const blog = await createSurvey(spec.surveys.blogInline);
  manifest.blogInline = {
    surveyId: blog.surveyId,
    questions: blog.questions,
  };
  console.log('blogInline', blog.surveyId);

  const search = await createSurvey(spec.surveys.searchInline);
  manifest.searchInline = {
    surveyId: search.surveyId,
    questions: search.questions,
  };
  console.log('searchInline', search.surveyId);

  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Skrev manifest: ${path.relative(root, manifestPath)}`);

  if (closeEnps) {
    await closeEnpsSurvey(spec.optionalCloseEnpsSurveyName || 'eNPS');
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});