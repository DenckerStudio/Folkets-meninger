import type { SomeMotorAutoSourceKind, SomeMotorRunResult } from '@/lib/admin/publishing-studio/some-motor/types';
import {
  listMissingSomeMotorOptionalEnvKeyNames,
  listMissingSomeMotorRequiredEnvKeys,
} from '@/lib/admin/publishing-studio/some-motor/env-deps';
import {
  readSomeMotorOpsGenerateBody,
  runOptionsFromOpsBody,
  type SomeMotorOpsGenerateBody,
  type SomeMotorOpsScope,
} from '@/lib/admin/publishing-studio/some-motor/ops-request';
import {
  recordSomeMotorRunFailure,
  recordSomeMotorRunSuccess,
  releaseSomeMotorRunLock,
  someMotorRunLockStatus,
  tryAcquireSomeMotorRunLock,
} from '@/lib/admin/publishing-studio/some-motor/run-lock';

export type { SomeMotorOpsScope, SomeMotorOpsGenerateBody };

export type RunSomeMotorFn = (
  now?: Date,
  actorUserId?: string | null,
  options?: {
    sourceKinds?: SomeMotorAutoSourceKind[];
    excludeBlogSlugs?: ReadonlySet<string>;
    dryRun?: boolean;
  },
) => Promise<SomeMotorRunResult>;

type JsonBody = Record<string, unknown>;

export type SomeMotorOpsGenerateResult = {
  status: number;
  body: JsonBody;
};

export type SomeMotorOpsGenerateDeps = {
  runSomeMotor: RunSomeMotorFn;
};

function storageUnavailable(): SomeMotorOpsGenerateResult {
  return {
    status: 503,
    body: { error: 'SUPABASE_SERVICE_ROLE_KEY mangler — utkastlagring er ikke tilgjengelig.' },
  };
}

function motorResultBody(body: SomeMotorOpsGenerateBody, result: SomeMotorRunResult): JsonBody {
  return {
    ok: true,
    status: 'completed',
    scope: body.scope,
    dryRun: result.dryRun === true,
    candidateCount: result.candidateCount ?? null,
    createdCount: result.created.length,
    skippedCount: result.skipped.length,
    created: result.created,
    skipped: result.skipped,
    previews: result.previews ?? null,
    channels: result.channels,
    missingOptionalEnv: listMissingSomeMotorOptionalEnvKeyNames(),
  };
}

async function executeMotor(
  body: SomeMotorOpsGenerateBody,
  deps: SomeMotorOpsGenerateDeps,
): Promise<JsonBody> {
  const result = await deps.runSomeMotor(new Date(), null, runOptionsFromOpsBody(body));
  if (!body.dryRun) {
    recordSomeMotorRunSuccess(result);
  }
  return motorResultBody(body, result);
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

  const parsed = await readSomeMotorOpsGenerateBody(request);
  if (!parsed.ok) {
    return { status: 400, body: { error: parsed.error } };
  }
  const body = parsed.body;

  if (body.dryRun && !body.sync) {
    return {
      status: 400,
      body: { error: 'dryRun krever sync: true (ingen bakgrunnslagring uten full respons).' },
    };
  }

  if (body.sync) {
    if (!tryAcquireSomeMotorRunLock()) {
      return {
        status: 200,
        body: {
          ok: true,
          status: 'already_running',
          scope: body.scope,
          lock: someMotorRunLockStatus(),
        },
      };
    }
    try {
      const completed = await executeMotor(body, deps);
      return { status: 200, body: completed };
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
        scope: body.scope,
        lock: someMotorRunLockStatus(),
      },
    };
  }

  const startWork = () =>
    deps
      .runSomeMotor(new Date(), null, runOptionsFromOpsBody(body))
      .then((result) => {
        recordSomeMotorRunSuccess(result);
        console.info(
          '[some-motor/ops] completed',
          JSON.stringify({
            scope: body.scope,
            created: result.created.length,
            skipped: result.skipped.length,
            candidates: result.candidateCount ?? null,
          }),
        );
      })
      .catch((err) => {
        const message = err instanceof Error ? err.message : String(err);
        recordSomeMotorRunFailure(message);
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
      scope: body.scope,
      lock: someMotorRunLockStatus(),
      missingOptionalEnv: listMissingSomeMotorOptionalEnvKeyNames(),
    },
  };
}