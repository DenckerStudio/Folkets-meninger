import type { SomeMotorAutoSourceKind, SomeMotorRunResult } from '@/lib/admin/publishing-studio/some-motor/types';
import {
  listMissingSomeMotorOptionalEnvKeyNames,
  listMissingSomeMotorRequiredEnvKeys,
} from '@/lib/admin/publishing-studio/some-motor/env-deps';
import {
  releaseSomeMotorRunLock,
  someMotorRunLockStatus,
  tryAcquireSomeMotorRunLock,
} from '@/lib/admin/publishing-studio/some-motor/run-lock';

export type SomeMotorOpsScope = 'all' | 'blog';

export type RunSomeMotorFn = (
  now?: Date,
  actorUserId?: string | null,
  options?: { sourceKinds?: SomeMotorAutoSourceKind[] },
) => Promise<SomeMotorRunResult>;

export type SomeMotorOpsGenerateBody = {
  scope?: SomeMotorOpsScope;
  /** Kun for tester og feilsøking — blokkerer ikke n8n. */
  sync?: boolean;
};

type JsonBody = Record<string, unknown>;

export type SomeMotorOpsGenerateResult = {
  status: number;
  body: JsonBody;
};

export type SomeMotorOpsGenerateDeps = {
  runSomeMotor: RunSomeMotorFn;
};

function scopeToSourceKinds(scope: SomeMotorOpsScope): SomeMotorAutoSourceKind[] | undefined {
  if (scope === 'blog') return ['blog'];
  return undefined;
}

async function parseOpsBody(request: Request): Promise<SomeMotorOpsGenerateBody> {
  try {
    const raw = await request.json();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const record = raw as Record<string, unknown>;
    const scope = record.scope === 'blog' ? 'blog' : 'all';
    const sync = record.sync === true;
    return { scope, sync };
  } catch {
    return {};
  }
}

function storageUnavailable(): SomeMotorOpsGenerateResult {
  return {
    status: 503,
    body: { error: 'SUPABASE_SERVICE_ROLE_KEY mangler — utkastlagring er ikke tilgjengelig.' },
  };
}

function runOptionsFromScope(scope: SomeMotorOpsScope) {
  const kinds = scopeToSourceKinds(scope);
  return kinds ? { sourceKinds: kinds } : {};
}

async function executeMotor(
  scope: SomeMotorOpsScope,
  deps: SomeMotorOpsGenerateDeps,
): Promise<JsonBody> {
  const result = await deps.runSomeMotor(new Date(), null, runOptionsFromScope(scope));
  return {
    ok: true,
    status: 'completed',
    scope,
    createdCount: result.created.length,
    skippedCount: result.skipped.length,
    created: result.created,
    skipped: result.skipped,
    channels: result.channels,
    missingOptionalEnv: listMissingSomeMotorOptionalEnvKeyNames(),
  };
}

export async function handleSomeMotorOpsGeneratePost(
  request: Request,
  hooks: { after?: (fn: () => void | Promise<void>) => void } = {},
  deps: SomeMotorOpsGenerateDeps,
): Promise<SomeMotorOpsGenerateResult> {
  const requiredMissing = listMissingSomeMotorRequiredEnvKeys();
  if (requiredMissing.length > 0) {
    return storageUnavailable();
  }

  const { scope = 'all', sync = false } = await parseOpsBody(request);

  if (sync) {
    if (!tryAcquireSomeMotorRunLock()) {
      return {
        status: 200,
        body: {
          ok: true,
          status: 'already_running',
          scope,
          lock: someMotorRunLockStatus(),
        },
      };
    }
    try {
      const body = await executeMotor(scope, deps);
      return { status: 200, body };
    } finally {
      releaseSomeMotorRunLock();
    }
  }

  if (!tryAcquireSomeMotorRunLock()) {
    return {
      status: 200,
      body: {
        ok: true,
        status: 'already_running',
        scope,
        lock: someMotorRunLockStatus(),
      },
    };
  }

  const startWork = () =>
    deps
      .runSomeMotor(new Date(), null, runOptionsFromScope(scope))
      .then((result) => {
        console.info(
          '[some-motor/ops] completed',
          JSON.stringify({
            scope,
            created: result.created.length,
            skipped: result.skipped.length,
          }),
        );
      })
      .catch((err) => {
        console.error('[some-motor/ops] background run failed:', err);
      })
      .finally(() => {
        releaseSomeMotorRunLock();
      });

  if (hooks.after) {
    hooks.after(() => {
      void startWork();
    });
  } else {
    void startWork();
  }

  return {
    status: 202,
    body: {
      ok: true,
      accepted: true,
      status: 'started',
      scope,
      lock: someMotorRunLockStatus(),
      missingOptionalEnv: listMissingSomeMotorOptionalEnvKeyNames(),
    },
  };
}