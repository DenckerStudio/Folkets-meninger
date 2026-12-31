import { randomBytes } from 'node:crypto';
import { PHASE_PRODUCTION_BUILD } from 'next/constants';
import { withPayload } from '@payloadcms/next/withPayload';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  output: 'standalone',
  outputFileTracingRoot: import.meta.dirname,
};

export default function config(phase: string) {
  // Next imports the Payload config during page collection. Never require live keys in CI.
  if (phase === PHASE_PRODUCTION_BUILD) {
    process.env.PAYLOAD_SECRET = randomBytes(32).toString('hex');
  }
  return withPayload(nextConfig);
}
