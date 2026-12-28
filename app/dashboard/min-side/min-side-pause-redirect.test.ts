import assert from 'node:assert/strict';
import { expectNextRedirect } from '@/lib/test/expect-next-redirect';

async function main(): Promise<void> {
  const prevServerPaused = process.env.FM_STEMME_PLUS_PAUSED;
  const prevPublicPaused = process.env.NEXT_PUBLIC_FM_STEMME_PLUS_PAUSED;
  process.env.FM_STEMME_PLUS_PAUSED = '1';
  process.env.NEXT_PUBLIC_FM_STEMME_PLUS_PAUSED = '1';

  const { default: MinSideNoklerRedirect } = await import('./nokler/page');
  const { default: MinSideStemmePlusRedirect } = await import('./stemme-plus/page');
  const { default: MinSideInnstillingerRoute } = await import('./innstillinger/page');

  await expectNextRedirect(() => MinSideNoklerRedirect(), /del=personvern/);
  await expectNextRedirect(
    () => MinSideStemmePlusRedirect({ searchParams: Promise.resolve({}) }),
    /del=personvern/,
  );
  await expectNextRedirect(
    () =>
      MinSideInnstillingerRoute({
        searchParams: Promise.resolve({ del: 'stemme-plus' }),
      }),
    /del=personvern/,
  );

  if (prevServerPaused === undefined) {
    delete process.env.FM_STEMME_PLUS_PAUSED;
  } else {
    process.env.FM_STEMME_PLUS_PAUSED = prevServerPaused;
  }
  if (prevPublicPaused === undefined) {
    delete process.env.NEXT_PUBLIC_FM_STEMME_PLUS_PAUSED;
  } else {
    process.env.NEXT_PUBLIC_FM_STEMME_PLUS_PAUSED = prevPublicPaused;
  }

  console.log('app/dashboard/min-side/min-side-pause-redirect.test.ts: ok');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});