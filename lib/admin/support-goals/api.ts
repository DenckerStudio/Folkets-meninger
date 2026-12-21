import { requireAdmin } from '@/lib/admin/gate';
import { parseSupportGoalBody } from '@/lib/admin/support-goals/validation';
import {
  createSupportGoal,
  deleteSupportGoal,
  listSupportGoals,
  updateSupportGoal,
} from '@/lib/admin/support-goals/service';

type AdminAuth = Awaited<ReturnType<typeof requireAdmin>>;

export type SupportGoalsApiDeps = {
  requireAdmin: () => Promise<AdminAuth>;
  listSupportGoals: typeof listSupportGoals;
  createSupportGoal: typeof createSupportGoal;
  updateSupportGoal: typeof updateSupportGoal;
  deleteSupportGoal: typeof deleteSupportGoal;
  serviceRoleConfigured: () => boolean;
};

export const supportGoalsApiDeps: SupportGoalsApiDeps = {
  requireAdmin,
  listSupportGoals,
  createSupportGoal,
  updateSupportGoal,
  deleteSupportGoal,
  serviceRoleConfigured: () => Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
};

function gateResponse(auth: AdminAuth) {
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  return null;
}

export async function handleSupportGoalsGet(_request: Request, deps = supportGoalsApiDeps) {
  const auth = await deps.requireAdmin();
  const denied = gateResponse(auth);
  if (denied) return denied;

  if (!deps.serviceRoleConfigured()) {
    return { status: 503, body: { error: 'Serveren er ikke konfigurert' } };
  }

  const goals = await deps.listSupportGoals();
  return { status: 200, body: { goals } };
}

export async function handleSupportGoalsPost(request: Request, deps = supportGoalsApiDeps) {
  const auth = await deps.requireAdmin();
  const denied = gateResponse(auth);
  if (denied) return denied;

  if (!deps.serviceRoleConfigured()) {
    return { status: 503, body: { error: 'Serveren er ikke konfigurert' } };
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { status: 400, body: { error: 'Ugyldig JSON' } };
  }

  const parsed = parseSupportGoalBody(body, false);
  if (!parsed.ok) {
    return { status: 400, body: { error: parsed.error } };
  }

  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  const goal = await deps.createSupportGoal(parsed.value, auth.userId);
  return { status: 201, body: { goal } };
}

export async function handleSupportGoalPatch(
  request: Request,
  id: string,
  deps = supportGoalsApiDeps,
) {
  const auth = await deps.requireAdmin();
  const denied = gateResponse(auth);
  if (denied) return denied;

  if (!deps.serviceRoleConfigured()) {
    return { status: 503, body: { error: 'Serveren er ikke konfigurert' } };
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { status: 400, body: { error: 'Ugyldig JSON' } };
  }

  const parsed = parseSupportGoalBody(body, true);
  if (!parsed.ok) {
    return { status: 400, body: { error: parsed.error } };
  }

  const goal = await deps.updateSupportGoal(id, parsed.value);
  return { status: 200, body: { goal } };
}

export async function handleSupportGoalDelete(id: string, deps = supportGoalsApiDeps) {
  const auth = await deps.requireAdmin();
  const denied = gateResponse(auth);
  if (denied) return denied;

  if (!deps.serviceRoleConfigured()) {
    return { status: 503, body: { error: 'Serveren er ikke konfigurert' } };
  }

  await deps.deleteSupportGoal(id);
  return { status: 200, body: { ok: true } };
}