export const POLL_THRESHOLD_POLL_EXISTS_MESSAGE =
  'Saken har allerede en avstemning, så det ble ikke laget et nytt utkast.' as const;

export type PollThresholdPollExistsConflict = {
  ok: false;
  status: 409;
  error: typeof POLL_THRESHOLD_POLL_EXISTS_MESSAGE;
};

export function pollThresholdPollExistsConflict(): PollThresholdPollExistsConflict {
  return { ok: false, status: 409, error: POLL_THRESHOLD_POLL_EXISTS_MESSAGE };
}