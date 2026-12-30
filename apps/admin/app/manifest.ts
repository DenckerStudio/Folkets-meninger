import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'FM Admin',
    short_name: 'FM Admin',
    description: 'Admin for Folkets Meninger',
    start_url: '/dashboard/admin',
    scope: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#00205b',
    icons: [
      {
        src: '/brand/png/app-icon-android-maskable-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/brand/png/app-icon-android-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/brand/png/app-icon-ios-180.png',
        sizes: '180x180',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  };
}