export type SakssokDossierJobControl = {
  readonly signal: AbortSignal;
};

export function createSakssokDossierJobControl(): {
  control: SakssokDossierJobControl;
  abort: (reason?: unknown) => void;
} {
  const controller = new AbortController();
  return {
    control: { signal: controller.signal },
    abort: (reason?: unknown) => {
      if (!controller.signal.aborted) {
        controller.abort(reason);
      }
    },
  };
}

export function assertSakssokJobActive(control: SakssokDossierJobControl): void {
  if (control.signal.aborted) {
    throw control.signal.reason ?? new Error('Sakssøk-jobben ble avbrutt.');
  }
}

export function isSakssokJobTimeoutError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const name = (error as { name?: string }).name;
  if (name === 'TimeoutError' || name === 'AbortError') return true;
  const message = (error as { message?: string }).message ?? '';
  return message.includes('tidsfrist');
}

export function sakssokJobTimeoutError(timeoutMs: number): Error {
  const err = new Error(
    `Sakssøk-jobben avbrøt etter ${Math.round(timeoutMs / 60_000)} minutter (tidsfrist).`,
  );
  err.name = 'TimeoutError';
  return err;
}

export function withSakssokJobTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  onTimeout: () => void,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      onTimeout();
      reject(sakssokJobTimeoutError(timeoutMs));
    }, timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}