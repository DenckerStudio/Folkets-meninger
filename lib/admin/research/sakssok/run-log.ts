type SakssokLogPayload = Record<string, string | number | boolean | null | undefined>;

const PREFIX = 'sakssok-run';

export function sakssokLog(step: string, payload: SakssokLogPayload = {}): void {
  const body = Object.fromEntries(
    Object.entries(payload).filter(([, v]) => v !== undefined),
  );
  console.info(`${PREFIX}:${step}`, JSON.stringify(body));
}

export function sakssokLogTiming(
  step: string,
  startedMs: number,
  payload: SakssokLogPayload = {},
): void {
  sakssokLog(step, { ...payload, duration_ms: Date.now() - startedMs });
}