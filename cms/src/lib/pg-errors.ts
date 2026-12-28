type PgErrorLike = { code?: string };

function readPgCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const direct = (error as PgErrorLike).code;
  if (typeof direct === 'string') return direct;
  if ('cause' in error && error.cause) {
    return readPgCode(error.cause);
  }
  return undefined;
}

export function isPgUniqueViolation(error: unknown): boolean {
  return readPgCode(error) === '23505';
}