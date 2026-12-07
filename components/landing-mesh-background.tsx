'use client';

import { useEffect, useState } from 'react';
import type { ComponentType } from 'react';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { shouldLoadLandingWebGlMesh } from '@/lib/client/heavy-visual-eligibility';
import { LandingMeshStatic } from '@/components/landing-mesh-static';

export { LANDING_MESH_MASK_STYLE } from '@/components/landing-mesh-static';

type LandingMeshBackgroundProps = {
  className?: string;
};

function scheduleIdleWork(work: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  if ('requestIdleCallback' in window) {
    const id = window.requestIdleCallback(work, { timeout: 2500 });
    return () => window.cancelIdleCallback(id);
  }
  const timer = setTimeout(work, 1);
  return () => clearTimeout(timer);
}

/**
 * Hero mesh: static CSS on first paint, mobile, low-end, and reduced motion.
 * Eligible desktops load WebGL via dynamic import after idle (not in first JS chunk).
 */
export function LandingMeshBackground({ className }: LandingMeshBackgroundProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [WebGlMesh, setWebGlMesh] = useState<ComponentType<{ className?: string }> | null>(null);

  const eligible = shouldLoadLandingWebGlMesh(reducedMotion);
  const showWebGl = eligible && WebGlMesh !== null;

  useEffect(() => {
    if (!eligible) return;

    return scheduleIdleWork(() => {
      void import('@/components/landing-mesh-webgl').then((mod) => {
        setWebGlMesh(() => mod.LandingMeshWebgl);
      });
    });
  }, [eligible]);

  return (
    <>
      {!showWebGl ? <LandingMeshStatic className={className} /> : null}
      {showWebGl && WebGlMesh ? <WebGlMesh className={className} /> : null}
    </>
  );
}