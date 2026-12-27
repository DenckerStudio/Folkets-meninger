import type { MetadataRoute } from 'next';
import { routes } from '@/lib/routes';
import { FLAG_NAVY } from '@/lib/motion/tokens';
import { SITE_NAME } from '@/lib/seo/metadata';

/** Lys app-bakgrunn (matcher markedsflater som innspill-siden). */
export const PWA_BACKGROUND_COLOR = '#f7f8fb';

export const PWA_THEME_COLOR = FLAG_NAVY;

export const PWA_START_URL = routes.saker;

export function buildWebAppManifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    description:
      'Følg Stortingssaker, del meninger og stem i nasjonale avstemninger — med åpne data og tydelig metode.',
    lang: 'nb',
    dir: 'ltr',
    start_url: PWA_START_URL,
    scope: '/',
    display: 'standalone',
    theme_color: PWA_THEME_COLOR,
    background_color: PWA_BACKGROUND_COLOR,
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
      {
        src: '/icon-192-maskable.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icon-512-maskable.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: 'Saker',
        short_name: 'Saker',
        description: 'Utforsk Stortingssaker',
        url: routes.saker,
        icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Avstemninger',
        short_name: 'Avstemninger',
        description: 'Se og stem i nasjonale avstemninger',
        url: routes.avstemninger,
        icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Varsler',
        short_name: 'Varsler',
        description: 'Varselinnstillinger på Min side',
        url: '/dashboard/min-side/innstillinger?del=varsler',
        icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
    ],
  };
}