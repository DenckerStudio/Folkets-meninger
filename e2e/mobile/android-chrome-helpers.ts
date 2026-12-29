import type { AndroidDevice } from 'playwright';
import type { Page } from '@playwright/test';

/** Reduce Chrome system-notification prompts on fresh emulator images. */
export async function prepareAndroidChrome(device: AndroidDevice): Promise<void> {
  await device.shell('am force-stop com.android.chrome');
  await device.shell('pm revoke com.android.chrome android.permission.POST_NOTIFICATIONS').catch(() => {
    // Older API levels may not define runtime notification permission.
  });
}

/** Dismiss in-app «Turn on notifications» style Chrome UI when it appears. */
export async function dismissChromeNotificationPrompt(page: Page): Promise<void> {
  const dismiss = page
    .getByRole('button', { name: /no thanks|not now|block|nei takk|ikke nå|avvis/i })
    .first();
  if (await dismiss.isVisible({ timeout: 2_000 }).catch(() => false)) {
    await dismiss.click();
  }
}