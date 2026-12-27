import type { MetadataRoute } from 'next';
import { buildWebAppManifest } from '@/lib/pwa/manifest-config';

export default function manifest(): MetadataRoute.Manifest {
  return buildWebAppManifest();
}