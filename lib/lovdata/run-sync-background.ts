import { syncLovdataArchives } from '@/lib/lovdata/sync-archives';
import {
  finishLovdataSyncJob,
  tryAcquireLovdataSyncLock,
} from '@/lib/lovdata/sync-job-state';

export async function startLovdataSyncInBackground(options: {
  force?: boolean;
}): Promise<'started' | 'already_running'> {
  const acquired = await tryAcquireLovdataSyncLock();
  if (!acquired) return 'already_running';

  void (async () => {
    try {
      const result = await syncLovdataArchives({ force: options.force });
      await finishLovdataSyncJob({
        status: 'done',
        result: result as unknown as Record<string, unknown>,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Lovdata-synk feilet';
      await finishLovdataSyncJob({ status: 'failed', error: message });
    }
  })();

  return 'started';
}